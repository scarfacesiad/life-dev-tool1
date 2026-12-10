import {
  addDays,
  addMinutes,
  differenceInCalendarDays,
  format,
  getISODay,
  startOfDay,
} from 'date-fns'
import { it } from 'date-fns/locale'
import type { CalendarEvent, Weekday } from '@/db/types'

/**
 * Ricorrenze in sottoinsieme di RFC 5545 (RRULE): giornaliera, settimanale (uno o più giorni),
 * mensile (stesso giorno del mese), con UNTIL facoltativo. Le occorrenze escluse sono in `exdates`,
 * quelle modificate sono eventi a parte con `seriesId` + `originalStart` (e il loro inizio originale
 * è anche in `exdates`, così la serie non le ridisegna).
 */
export type Freq = 'DAILY' | 'WEEKLY' | 'MONTHLY'

export interface Rule {
  freq: Freq
  /** Solo WEEKLY: giorni della settimana (1 = lunedì). */
  byDay: Weekday[]
  /** Solo MONTHLY: giorno del mese. */
  byMonthDay: number | null
  /** Ultimo inizio possibile (ISO), incluso. */
  until: string | null
}

const ICAL_DAYS = ['MO', 'TU', 'WE', 'TH', 'FR', 'SA', 'SU'] as const

/** "20261231T225959Z" ↔ ISO. */
export const toIcalUtc = (iso: string) =>
  new Date(iso)
    .toISOString()
    .replace(/[-:]/g, '')
    .replace(/\.\d{3}/, '')

export function fromIcalUtc(s: string): string | null {
  const m = /^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})Z?)?$/.exec(s)
  if (!m) return null
  const [, y, mo, d, h = '23', mi = '59', se = '59'] = m
  return new Date(Date.UTC(+y, +mo - 1, +d, +h, +mi, +se)).toISOString()
}

export function parseRule(rrule: string | null | undefined): Rule | null {
  if (!rrule) return null
  const parts = new Map(
    rrule
      .replace(/^RRULE:/i, '')
      .split(';')
      .map((p) => p.split('=') as [string, string])
      .map(([k, v]) => [k.toUpperCase(), v ?? ''] as const),
  )
  const freq = parts.get('FREQ') as Freq | undefined
  if (freq !== 'DAILY' && freq !== 'WEEKLY' && freq !== 'MONTHLY') return null
  const byDay = (parts.get('BYDAY') ?? '')
    .split(',')
    .map((d) => ICAL_DAYS.indexOf(d.trim().toUpperCase() as (typeof ICAL_DAYS)[number]) + 1)
    .filter((n) => n > 0)
    .sort() as Weekday[]
  const md = Number(parts.get('BYMONTHDAY'))
  const until = parts.get('UNTIL')
  return {
    freq,
    byDay: freq === 'WEEKLY' ? byDay : [],
    byMonthDay: freq === 'MONTHLY' && md >= 1 && md <= 31 ? md : null,
    until: until ? fromIcalUtc(until) : null,
  }
}

export function formatRule(r: Rule): string {
  const parts = [`FREQ=${r.freq}`]
  if (r.freq === 'WEEKLY' && r.byDay.length)
    parts.push(
      `BYDAY=${[...r.byDay]
        .sort()
        .map((d) => ICAL_DAYS[d - 1])
        .join(',')}`,
    )
  if (r.freq === 'MONTHLY' && r.byMonthDay) parts.push(`BYMONTHDAY=${r.byMonthDay}`)
  if (r.until) parts.push(`UNTIL=${toIcalUtc(r.until)}`)
  return parts.join(';')
}

// ---------- Scelta "Ripeti" del form ----------

/** Come si ripete, indipendentemente dalla data di partenza (che decide giorno/giorno del mese). */
export interface Repeat {
  freq: Freq | 'NONE'
  /** WEEKLY: giorni scelti; vuoto = lo stesso giorno della settimana dell'inizio. */
  byDay: Weekday[]
  /** MONTHLY: giorno del mese; null = quello dell'inizio. */
  monthDay: number | null
  until: string | null
}

export const NO_REPEAT: Repeat = { freq: 'NONE', byDay: [], monthDay: null, until: null }

export function repeatFromRule(rule: Rule | null): Repeat {
  if (!rule) return NO_REPEAT
  return { freq: rule.freq, byDay: rule.byDay, monthDay: rule.byMonthDay, until: rule.until }
}

/** RRULE per una serie che parte da `anchor`. */
export function ruleFor(repeat: Repeat, anchor: Date): string | null {
  if (repeat.freq === 'NONE') return null
  const wd = getISODay(anchor) as Weekday
  return formatRule({
    freq: repeat.freq,
    byDay: repeat.freq === 'WEEKLY' ? (repeat.byDay.length ? repeat.byDay : [wd]) : [],
    byMonthDay: repeat.freq === 'MONTHLY' ? (repeat.monthDay ?? anchor.getDate()) : null,
    until: repeat.until,
  })
}

/** Stessa regola? (per capire se nel form è cambiata la ripetizione) */
export function sameRepeat(a: Repeat, b: Repeat, anchor: Date) {
  return ruleFor(a, anchor) === ruleFor(b, anchor)
}

/**
 * Sposta la regola con l'inizio della serie (trascinamento "tutti"): i giorni della settimana
 * scorrono della stessa quantità, il giorno del mese diventa quello del nuovo inizio.
 */
export function shiftRule(rrule: string, from: Date, to: Date): string {
  const r = parseRule(rrule)
  if (!r) return rrule
  const dd = differenceInCalendarDays(to, from)
  return formatRule({
    ...r,
    byDay: r.byDay.map((d) => ((((d - 1 + dd) % 7) + 7) % 7) + 1) as Weekday[],
    byMonthDay: r.freq === 'MONTHLY' ? to.getDate() : null,
  })
}

const WEEKDAY_NAMES: Record<Weekday, string> = {
  1: 'lunedì',
  2: 'martedì',
  3: 'mercoledì',
  4: 'giovedì',
  5: 'venerdì',
  6: 'sabato',
  7: 'domenica',
}
const WEEKDAY_ABBR: Record<Weekday, string> = {
  1: 'lun',
  2: 'mar',
  3: 'mer',
  4: 'gio',
  5: 'ven',
  6: 'sab',
  7: 'dom',
}

export const weekdayName = (d: Weekday) => WEEKDAY_NAMES[d]

/** "Ogni settimana il giovedì", "Ogni mese il giorno 10", "Ogni giorno feriale (lun–ven)"… */
export function describeRepeat(repeat: Repeat, anchor: Date): string {
  if (repeat.freq === 'NONE') return 'Non si ripete'
  let s: string
  if (repeat.freq === 'DAILY') s = 'Ogni giorno'
  else if (repeat.freq === 'MONTHLY')
    s = `Ogni mese il giorno ${repeat.monthDay ?? anchor.getDate()}`
  else {
    const days = repeat.byDay.length ? [...repeat.byDay].sort() : [getISODay(anchor) as Weekday]
    if (days.length === 7) s = 'Ogni settimana, tutti i giorni'
    else if (days.length === 5 && days.join() === '1,2,3,4,5') s = 'Ogni giorno feriale (lun–ven)'
    else if (days.length === 1) s = `Ogni settimana il ${WEEKDAY_NAMES[days[0]]}`
    else s = `Ogni settimana: ${days.map((d) => WEEKDAY_ABBR[d]).join(', ')}`
  }
  if (repeat.until) s += `, fino al ${format(new Date(repeat.until), 'd MMM yyyy', { locale: it })}`
  return s
}

// ---------- Espansione ----------

/** L'evento appartiene a una ricorrenza (serie o eccezione)? */
export const isRecurring = (e: Pick<CalendarEvent, 'rrule' | 'seriesId'>) =>
  !!e.rrule || !!e.seriesId

/**
 * Inizi (e fini) delle occorrenze di una serie che toccano [from, to).
 * L'orario resta quello locale dell'inizio anche col cambio dell'ora legale.
 */
export function expandSeries(
  e: Pick<CalendarEvent, 'start' | 'end' | 'rrule' | 'exdates' | 'allDay'>,
  fromIso: string,
  toIso: string,
): { start: Date; end: Date }[] {
  const rule = parseRule(e.rrule)
  const first = new Date(e.start)
  const firstEnd = new Date(e.end)
  if (!rule) return []
  const from = new Date(fromIso)
  const to = new Date(toIso)
  const until = rule.until ? new Date(rule.until) : null
  const excluded = new Set(e.exdates.map((x) => new Date(x).getTime()))
  const durMs = firstEnd.getTime() - first.getTime()
  const durDays = differenceInCalendarDays(firstEnd, first)
  const minutesOfDay = first.getHours() * 60 + first.getMinutes()
  const weekdays = rule.byDay.length ? rule.byDay : [getISODay(first) as Weekday]
  const monthDay = rule.byMonthDay ?? first.getDate()

  // si parte qualche giorno prima di `from` per prendere gli eventi lunghi iniziati prima
  const back = Math.ceil(durMs / 864e5) + 1
  let day = startOfDay(first > addDays(from, -back) ? first : addDays(from, -back))
  const out: { start: Date; end: Date }[] = []
  for (let guard = 0; day < to && guard < 800; guard++, day = addDays(day, 1)) {
    const ok =
      rule.freq === 'DAILY' ||
      (rule.freq === 'WEEKLY' && weekdays.includes(getISODay(day) as Weekday)) ||
      (rule.freq === 'MONTHLY' && day.getDate() === monthDay)
    if (!ok) continue
    const start = addMinutes(day, minutesOfDay)
    if (start < first) continue
    if (until && start > until) break
    if (excluded.has(start.getTime())) continue
    const end = e.allDay ? addDays(start, durDays) : new Date(start.getTime() + durMs)
    if (end > from && start < to) out.push({ start, end })
  }
  return out
}

/** Inizio della prima occorrenza successiva a `after` (per capire se una serie è "finita"). */
export function hasOccurrenceFrom(
  e: Pick<CalendarEvent, 'start' | 'end' | 'rrule' | 'exdates' | 'allDay'>,
  fromIso: string,
  days = 400,
) {
  return expandSeries(e, fromIso, addDays(new Date(fromIso), days).toISOString()).length > 0
}
