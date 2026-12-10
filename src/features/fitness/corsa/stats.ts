import type { DayKey, MonthKey, Run } from '@/db/types'
import {
  addDaysKey,
  addMonthsKey,
  formatDayShort,
  monthDaysKeys,
  monthOfDay,
  weekStartKey,
} from '@/lib/dates'
import { formatNumber, percentChange } from '@/lib/numbers'

// ---------- Formati ----------

/** "5,3 km" (fino a 2 decimali). */
export const formatKm = (km: number, digits = 2) => `${formatNumber(km, digits)} km`

/** "32:15" sotto l'ora, "1:05:30" oltre. */
export function formatRunDuration(sec: number) {
  const s = Math.max(0, Math.round(sec))
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  const r = String(s % 60).padStart(2, '0')
  return h ? `${h}:${String(m).padStart(2, '0')}:${r}` : `${m}:${r}`
}

/** Secondi per km; null senza durata o con km non validi. */
export function paceSecPerKm(run: Pick<Run, 'km' | 'durationSec'>): number | null {
  if (!run.durationSec || !(run.km > 0)) return null
  return run.durationSec / run.km
}

/** "5:32 /km". */
export function formatPace(secPerKm: number | null, unit = true) {
  if (secPerKm == null || !Number.isFinite(secPerKm)) return '—'
  const s = Math.round(secPerKm)
  const txt = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
  return unit ? `${txt} /km` : txt
}

/** Ore, minuti e secondi (stringhe dei campi del form) → secondi; null se vuoti, NaN se non validi. */
export function durationFromParts(h: string, m: string, s: string): number | null {
  const parts = [h, m, s].map((v) => v.trim())
  if (parts.every((p) => p === '')) return null
  const [hh, mm, ss] = parts.map((p) => (p === '' ? 0 : Number(p)))
  if (![hh, mm, ss].every((n) => Number.isInteger(n) && n >= 0) || mm > 59 || ss > 59) return NaN
  return hh * 3600 + mm * 60 + ss
}

/** Secondi → campi del form. */
export function durationToParts(sec: number | null): [string, string, string] {
  if (sec == null) return ['', '', '']
  const h = Math.floor(sec / 3600)
  const m = Math.floor((sec % 3600) / 60)
  const s = Math.round(sec % 60)
  return [h ? String(h) : '', String(m), s ? String(s) : '']
}

/** Passo plausibile: tra 2:00 e 20:00 min/km. */
export const plausiblePace = (secPerKm: number) => secPerKm >= 120 && secPerKm <= 1200

// ---------- Ordinamenti e classifiche ----------

/** Dalla più vecchia; a parità di giorno, in ordine di inserimento. */
export const byDate = (a: Run, b: Run) =>
  a.day.localeCompare(b.day) || a.createdAt.localeCompare(b.createdAt)

export type RankScope = 'all' | 'year' | 'month'

export function inScope(run: Run, scope: RankScope, today: DayKey) {
  if (scope === 'year') return run.day.slice(0, 4) === today.slice(0, 4)
  if (scope === 'month') return monthOfDay(run.day) === monthOfDay(today)
  return true
}

/** Corse singole dalla più lunga; a parità di km vince la prima fatta. */
export function rankByDistance(runs: Run[], scope: RankScope, today: DayKey) {
  return runs.filter((r) => inScope(r, scope, today)).sort((a, b) => b.km - a.km || byDate(a, b))
}

/** Solo corse con durata, dal passo più veloce; a parità vince la più lunga. */
export function rankByPace(runs: Run[], scope: RankScope, today: DayKey) {
  return runs
    .filter((r) => inScope(r, scope, today) && paceSecPerKm(r) != null)
    .sort((a, b) => paceSecPerKm(a)! - paceSecPerKm(b)! || b.km - a.km || byDate(a, b))
}

export const MEDALS = ['🥇', '🥈', '🥉'] as const

// ---------- Periodi del grafico ----------

export type Zoom = 'week' | 'month' | 'year'

export interface Period {
  zoom: Zoom
  from: DayKey
  to: DayKey
}

/** Periodo (settimana lun–dom, mese, anno) che contiene il giorno. */
export function periodOf(zoom: Zoom, day: DayKey): Period {
  if (zoom === 'week') {
    const from = weekStartKey(day)
    return { zoom, from, to: addDaysKey(from, 6) }
  }
  if (zoom === 'month') {
    const days = monthDaysKeys(monthOfDay(day))
    return { zoom, from: days[0], to: days[days.length - 1] }
  }
  const y = day.slice(0, 4)
  return { zoom, from: `${y}-01-01`, to: `${y}-12-31` }
}

/** Periodo precedente (n = -1) o successivo (n = 1). */
export function shiftPeriod(p: Period, n: number): Period {
  if (p.zoom === 'week') return periodOf('week', addDaysKey(p.from, 7 * n))
  if (p.zoom === 'month') return periodOf('month', `${addMonthsKey(monthOfDay(p.from), n)}-01`)
  return periodOf('year', `${Number(p.from.slice(0, 4)) + n}-01-01`)
}

export const runsIn = (runs: Run[], from: DayKey, to: DayKey) =>
  runs.filter((r) => r.day >= from && r.day <= to)

export interface Bucket {
  key: string
  from: DayKey
  to: DayKey
  km: number
  runs: Run[]
}

/** Raggruppamento del grafico: giorni (settimana, mese), settimane del mese, mesi (anno). */
export type Grouping = 'day' | 'week' | 'month'

export const defaultGrouping = (zoom: Zoom): Grouping => (zoom === 'year' ? 'month' : 'day')

/** Barre del periodo: più corse nello stesso giorno si sommano. */
export function buckets(runs: Run[], period: Period, grouping: Grouping): Bucket[] {
  const ranges: Array<[string, DayKey, DayKey]> = []
  if (grouping === 'day') {
    for (let d = period.from; d <= period.to; d = addDaysKey(d, 1)) ranges.push([d, d, d])
  } else if (grouping === 'week') {
    // settimane lun–dom tagliate ai confini del periodo
    let start = period.from
    while (start <= period.to) {
      const end = addDaysKey(weekStartKey(start), 6)
      const to = end < period.to ? end : period.to
      ranges.push([start, start, to])
      start = addDaysKey(to, 1)
    }
  } else {
    let m: MonthKey = monthOfDay(period.from)
    while (`${m}-01` <= period.to) {
      const days = monthDaysKeys(m)
      ranges.push([m, days[0], days[days.length - 1]])
      m = addMonthsKey(m, 1)
    }
  }
  return ranges.map(([key, from, to]) => {
    const list = runsIn(runs, from, to).sort(byDate)
    return { key, from, to, km: sumKm(list), runs: list }
  })
}

/** Etichetta di una barra della settimana di un mese: "1–7 dic". */
export function weekRangeLabel(from: DayKey, to: DayKey) {
  const [d1, mon] = formatDayShort(from).split(' ')
  return from === to ? `${d1} ${mon}` : `${d1}–${Number(to.slice(8))} ${mon}`
}

// ---------- Statistiche ----------

/** Somma arrotondata ai metri (evita 0,30000000000000004). */
export const sumKm = (runs: Run[]) => Math.round(runs.reduce((t, r) => t + r.km, 0) * 1000) / 1000

export interface PeriodStats {
  km: number
  count: number
  avgKm: number | null
  longest: Run | null
  /** Durata e passo medio sulle sole corse con durata. */
  timedSec: number
  avgPace: number | null
  previousKm: number
  /** Variazione % dei km rispetto al periodo precedente; null se prima erano 0. */
  change: number | null
}

export function periodStats(runs: Run[], period: Period): PeriodStats {
  const list = runsIn(runs, period.from, period.to)
  const prev = shiftPeriod(period, -1)
  const previousKm = sumKm(runsIn(runs, prev.from, prev.to))
  const km = sumKm(list)
  const timed = list.filter((r) => paceSecPerKm(r) != null)
  const timedSec = timed.reduce((t, r) => t + r.durationSec!, 0)
  const timedKm = sumKm(timed)
  return {
    km,
    count: list.length,
    avgKm: list.length ? km / list.length : null,
    longest: list.reduce<Run | null>((best, r) => (!best || r.km > best.km ? r : best), null),
    timedSec,
    avgPace: timedKm > 0 ? timedSec / timedKm : null,
    previousKm,
    change: percentChange(km, previousKm),
  }
}

/** Settimane consecutive (fino a questa) con almeno una corsa; questa conta solo se c'è già. */
export function runWeekStreak(runs: Run[], today: DayKey) {
  const weeks = new Set(runs.filter((r) => r.day <= today).map((r) => weekStartKey(r.day)))
  let w = weekStartKey(today)
  if (!weeks.has(w)) w = addDaysKey(w, -7)
  let n = 0
  while (weeks.has(w)) {
    n++
    w = addDaysKey(w, -7)
  }
  return n
}

/** Serie di settimane più lunga di sempre. */
export function bestRunWeekStreak(runs: Run[]) {
  const weeks = [...new Set(runs.map((r) => weekStartKey(r.day)))].sort()
  let best = 0
  let cur = 0
  let prev: DayKey | null = null
  for (const w of weeks) {
    cur = prev && addDaysKey(prev, 7) === w ? cur + 1 : 1
    best = Math.max(best, cur)
    prev = w
  }
  return best
}
