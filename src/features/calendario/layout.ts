import { addDays, addMonths, differenceInMinutes, format, startOfDay } from 'date-fns'
import { it } from 'date-fns/locale'
import type { CalendarEvent, DayKey, MonthKey } from '@/db/types'
import {
  addDaysKey,
  monthDaysKeys,
  monthOfDay,
  parseDay,
  toDayKey,
  weekStartKey,
} from '@/lib/dates'
import { expandSeries } from './recurrence'

export type CalendarView = 'day' | '3days' | 'week' | 'month' | 'agenda'

export const VIEW_LABELS: Record<CalendarView, string> = {
  day: 'Giorno',
  '3days': '3 giorni',
  week: 'Settimana',
  month: 'Mese',
  agenda: 'Programma',
}

/** Giorni mostrati nella vista Programma. */
export const AGENDA_DAYS = 30
export const HOUR_PX = 48
export const SNAP_MIN = 15

/** Data di calendario reale (il calendario non usa il giorno logico). */
export const calendarToday = (now: Date = new Date()) => toDayKey(now)

/** Colonne di una vista a griglia oraria. */
export function viewDays(view: CalendarView, date: DayKey): DayKey[] {
  const n =
    view === 'day'
      ? 1
      : view === '3days'
        ? 3
        : view === 'week'
          ? 7
          : view === 'agenda'
            ? AGENDA_DAYS
            : 0
  const start = view === 'week' ? weekStartKey(date) : date
  if (view === 'month') return monthGridDays(monthOfDay(date))
  return Array.from({ length: n }, (_, i) => addDaysKey(start, i))
}

/** 6 settimane (da lunedì) che contengono il mese. */
export function monthGridDays(month: MonthKey): DayKey[] {
  const start = weekStartKey(monthDaysKeys(month)[0])
  return Array.from({ length: 42 }, (_, i) => addDaysKey(start, i))
}

/** Avanti/indietro di un passo della vista. */
export function shiftDate(view: CalendarView, date: DayKey, dir: 1 | -1): DayKey {
  switch (view) {
    case 'day':
      return addDaysKey(date, dir)
    case '3days':
      return addDaysKey(date, 3 * dir)
    case 'week':
      return addDaysKey(date, 7 * dir)
    case 'agenda':
      return addDaysKey(date, AGENDA_DAYS * dir)
    case 'month':
      return toDayKey(addMonths(parseDay(`${monthOfDay(date)}-01`), dir))
  }
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

/** Titolo dell'header: "Dicembre 2026", "Nov – dic 2026", "Dic 2026 – gen 2027". */
export function viewTitle(view: CalendarView, date: DayKey) {
  if (view === 'month') return cap(format(parseDay(date), 'MMMM yyyy', { locale: it }))
  const days = viewDays(view, date)
  const a = parseDay(days[0])
  const b = parseDay(days[days.length - 1])
  if (format(a, 'yyyy-MM') === format(b, 'yyyy-MM'))
    return cap(format(a, 'MMMM yyyy', { locale: it }))
  if (a.getFullYear() === b.getFullYear())
    return `${cap(format(a, 'MMM', { locale: it }))} – ${format(b, 'MMM yyyy', { locale: it })}`
  return `${cap(format(a, 'MMM yyyy', { locale: it }))} – ${format(b, 'MMM yyyy', { locale: it })}`
}

/** Intervallo [from, to) in ISO dei giorni indicati (per la query). */
export function daysRangeIso(days: DayKey[]) {
  return {
    from: parseDay(days[0]).toISOString(),
    to: addDays(parseDay(days[days.length - 1]), 1).toISOString(),
  }
}

/** Una occorrenza da disegnare: un evento singolo, un'eccezione o una ripetizione di una serie. */
export interface Occurrence {
  /** id + inizio (unico anche per le ripetizioni). */
  key: string
  event: CalendarEvent
  start: Date
  end: Date
  /** Anteprima durante un trascinamento o per un evento non ancora salvato. */
  ghost?: boolean
}

export function occurrencesInRange(
  events: CalendarEvent[],
  fromIso: string,
  toIso: string,
): Occurrence[] {
  const out: Occurrence[] = []
  for (const e of events) {
    if (e.rrule) {
      for (const o of expandSeries(e, fromIso, toIso))
        out.push({ key: `${e.id}@${o.start.toISOString()}`, event: e, start: o.start, end: o.end })
    } else if (e.start < toIso && e.end > fromIso) {
      out.push({ key: e.id, event: e, start: new Date(e.start), end: new Date(e.end) })
    }
  }
  return out.sort(
    (a, b) => a.start.getTime() - b.start.getTime() || b.end.getTime() - a.end.getTime(),
  )
}

/** L'occorrenza tocca il giorno? (fine esclusa) */
export function touchesDay(o: Pick<Occurrence, 'start' | 'end'>, day: DayKey) {
  const d0 = parseDay(day)
  const d1 = addDays(d0, 1)
  return o.start < d1 && o.end > d0
}

export interface Segment {
  occ: Occurrence
  /** Minuti dall'inizio del giorno (0–1440). */
  top: number
  bottom: number
  /** Continua dal giorno prima / nel giorno dopo. */
  cutStart: boolean
  cutEnd: boolean
  col: number
  cols: number
  /** Colonne occupate (si allarga a destra se libere). */
  span: number
}

/** Pezzi degli eventi con orario in un giorno, impaginati come Google Calendar (affiancati se sovrapposti). */
export function daySegments(occs: Occurrence[], day: DayKey): Segment[] {
  const d0 = startOfDay(parseDay(day))
  const segs: Segment[] = occs
    .filter((o) => !o.event.allDay && touchesDay(o, day))
    .map((occ) => {
      const top = Math.max(0, differenceInMinutes(occ.start, d0))
      const bottom = Math.min(1440, differenceInMinutes(occ.end, d0))
      return {
        occ,
        top,
        bottom,
        cutStart: top === 0 && occ.start < d0,
        cutEnd: bottom === 1440 && differenceInMinutes(occ.end, d0) > 1440,
        col: 0,
        cols: 1,
        span: 1,
      }
    })
    .sort((a, b) => a.top - b.top || b.bottom - a.bottom)
  return layoutColumns(segs)
}

/** Durata minima "visiva" di un evento (un evento da 5 minuti occupa comunque 15 minuti di altezza). */
const MIN_VISUAL = 15
const visualBottom = (s: Pick<Segment, 'top' | 'bottom'>) => Math.max(s.bottom, s.top + MIN_VISUAL)

/**
 * Gruppi di eventi che si sovrappongono → colonne. Ogni evento va nella prima colonna libera;
 * la larghezza è 1/(colonne del gruppo) e si allarga verso destra finché non trova un altro evento.
 */
export function layoutColumns<T extends Pick<Segment, 'top' | 'bottom' | 'col' | 'cols' | 'span'>>(
  sorted: T[],
): T[] {
  let group: T[] = []
  let columnsEnd: number[] = []
  let groupEnd = -1

  const flush = () => {
    const cols = columnsEnd.length
    for (const s of group) {
      s.cols = cols
      let span = 1
      while (
        s.col + span < cols &&
        !group.some(
          (o) =>
            o !== s && o.col === s.col + span && o.top < visualBottom(s) && visualBottom(o) > s.top,
        )
      )
        span++
      s.span = span
    }
    group = []
    columnsEnd = []
  }

  for (const s of sorted) {
    if (group.length && s.top >= groupEnd) flush()
    let col = columnsEnd.findIndex((end) => end <= s.top)
    if (col < 0) {
      col = columnsEnd.length
      columnsEnd.push(0)
    }
    columnsEnd[col] = visualBottom(s)
    s.col = col
    group.push(s)
    groupEnd = Math.max(group.length > 1 ? groupEnd : -1, visualBottom(s))
  }
  if (group.length) flush()
  return sorted
}

/** Eventi "tutto il giorno" che toccano il giorno. */
export const allDayFor = (occs: Occurrence[], day: DayKey) =>
  occs.filter((o) => o.event.allDay && touchesDay(o, day))

/** Arrotonda i minuti allo slot da 15. */
export const snapMinutes = (min: number, step = SNAP_MIN) =>
  Math.max(0, Math.min(1440 - step, Math.floor(min / step) * step))

/** Testo nero o bianco a seconda della luminosità del colore (hex). */
export function textOn(hex: string) {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim())
  if (!m) return '#fff'
  const n = parseInt(m[1], 16)
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => {
    const c = v / 255
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  })
  const L = 0.2126 * r + 0.7152 * g + 0.0722 * b
  return L > 0.45 ? '#1f1f1f' : '#fff'
}

/**
 * Elenchi per giorno (Mese, Programma): "tutto il giorno" in ogni giorno che toccano,
 * gli eventi con orario solo nel giorno in cui iniziano (o nel primo giorno mostrato se iniziano prima).
 */
export function listedOn(
  o: Pick<Occurrence, 'start' | 'end' | 'event'>,
  day: DayKey,
  firstShown: DayKey,
) {
  if (o.event.allDay) return touchesDay(o, day)
  const startDay = toDayKey(o.start)
  return startDay === day || (day === firstShown && startDay < day && touchesDay(o, day))
}

/** Occorrenza finta per le anteprime (nuovo evento, to-do trascinata). */
export function ghostOccurrence(
  key: string,
  title: string,
  start: Date,
  end: Date,
  categoryId: string | null = null,
): Occurrence {
  return {
    key,
    ghost: true,
    start,
    end,
    event: {
      id: key,
      title,
      start: start.toISOString(),
      end: end.toISOString(),
      allDay: false,
      categoryId,
      description: '',
      rrule: null,
      exdates: [],
      seriesId: null,
      originalStart: null,
      todoId: null,
      workoutSessionId: null,
      createdAt: '',
      updatedAt: '',
    },
  }
}

/** Tipo MIME del trascinamento di una to-do sulla griglia. */
export const TODO_DRAG_TYPE = 'application/x-urlife-todo'

/** Dove aprire il popover rapido: bordi della colonna del giorno e altezza del puntatore. */
export interface Anchor {
  left: number
  right: number
  y: number
}
