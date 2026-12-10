import type {
  Checkin,
  CheckinAnswerType,
  CheckinQuestion,
  DayKey,
  MonthKey,
  Weekday,
} from '@/db/types'
import {
  addDaysKey,
  addMonthsKey,
  monthDaysKeys,
  monthOfDay,
  rangeKeys,
  weekdayOf,
  weekStartKey,
} from '@/lib/dates'
import { isDone } from './logic'

export type ChartPeriod = 'week' | 'month' | 'quarter'

/** Tipi di risposta che si possono mettere nel grafico (numerici). */
export const NUMERIC_TYPES: CheckinAnswerType[] = ['scale5', 'slider10', 'yesno', 'yesPartialNo']
export const isNumericQuestion = (q: Pick<CheckinQuestion, 'type'>) =>
  NUMERIC_TYPES.includes(q.type)

/**
 * Punteggio 1–10 di una risposta (decisione 47: 1–5 → 1–10 lineare, 1→1, 5→10).
 * Sì/No: 10/1; Sì/In parte/No: 10/5,5/1. Null se non c'è una risposta numerica.
 */
export function normalize(type: CheckinAnswerType, value: unknown): number | null {
  if (typeof value !== 'number' || Number.isNaN(value)) return null
  switch (type) {
    case 'scale5':
      return 1 + ((value - 1) * 9) / 4
    case 'slider10':
      return value
    case 'yesno':
      return value ? 10 : 1
    case 'yesPartialNo':
      return 1 + (value * 9) / 2
    default:
      return null
  }
}

/** Intervallo di giorni del periodo che contiene `anchor`. */
export function periodRange(period: ChartPeriod, anchor: DayKey): { from: DayKey; to: DayKey } {
  if (period === 'week') {
    const from = weekStartKey(anchor)
    return { from, to: addDaysKey(from, 6) }
  }
  const month = monthOfDay(anchor)
  const first = period === 'month' ? month : addMonthsKey(month, -2)
  const last = monthDaysKeys(month)
  return { from: monthDaysKeys(first)[0], to: last[last.length - 1] }
}

/** Sposta l'ancora di un periodo avanti/indietro. */
export function shiftAnchor(period: ChartPeriod, anchor: DayKey, dir: 1 | -1): DayKey {
  if (period === 'week') return addDaysKey(anchor, 7 * dir)
  const months = period === 'month' ? 1 : 3
  return `${addMonthsKey(monthOfDay(anchor), months * dir)}-01`
}

export type ChartRow = { day: DayKey } & Record<string, number | null | DayKey>

/** Una riga per giorno del periodo con il punteggio 1–10 di ogni domanda (null se manca). */
export function chartRows(
  checkins: Checkin[],
  questions: CheckinQuestion[],
  from: DayKey,
  to: DayKey,
) {
  const byDay = new Map(checkins.map((c) => [c.day, c]))
  return rangeKeys(from, to).map((day) => {
    const c = byDay.get(day)
    const row: ChartRow = { day }
    for (const q of questions) row[q.id] = c ? normalize(q.type, c.answers[q.id]?.value) : null
    return row
  })
}

const mean = (xs: number[]) => (xs.length ? xs.reduce((s, x) => s + x, 0) / xs.length : null)

/** Media 1–10 di ogni domanda sui check-in del periodo. */
export function averagesByQuestion(checkins: Checkin[], questions: CheckinQuestion[]) {
  const out: Record<string, number | null> = {}
  for (const q of questions) {
    const xs = checkins
      .map((c) => normalize(q.type, c.answers[q.id]?.value))
      .filter((x): x is number => x != null)
    out[q.id] = mean(xs)
  }
  return out
}

/** Giorno della settimana migliore e peggiore per una domanda (media 1–10), servono ≥2 giorni diversi. */
export function bestWorstWeekday(checkins: Checkin[], q: CheckinQuestion | undefined) {
  if (!q) return null
  const by = new Map<Weekday, number[]>()
  for (const c of checkins) {
    const v = normalize(q.type, c.answers[q.id]?.value)
    if (v == null) continue
    const wd = weekdayOf(c.day)
    by.set(wd, [...(by.get(wd) ?? []), v])
  }
  if (by.size < 2) return null
  const avgs = [...by.entries()].map(([weekday, xs]) => ({
    weekday,
    avg: mean(xs)!,
    count: xs.length,
  }))
  avgs.sort((a, b) => b.avg - a.avg || a.weekday - b.weekday)
  const best = avgs[0]
  const worst = avgs[avgs.length - 1]
  if (best.avg === worst.avg) return null
  return { best, worst }
}

/** Celle della heatmap di un mese (settimana da lunedì): null = cella vuota prima del giorno 1. */
export function heatmapCells(month: MonthKey, checkins: Checkin[], q: CheckinQuestion | undefined) {
  const days = monthDaysKeys(month)
  const byDay = new Map(checkins.map((c) => [c.day, c]))
  const lead = weekdayOf(days[0]) - 1
  const cells: Array<{ day: DayKey; score: number | null; checkin: Checkin | null } | null> =
    Array(lead).fill(null)
  for (const day of days) {
    const c = byDay.get(day) ?? null
    cells.push({
      day,
      checkin: c,
      score: c && q ? normalize(q.type, c.answers[q.id]?.value) : null,
    })
  }
  return cells
}

/** Solo i check-in completati (i "a metà" non entrano nelle statistiche). */
export const doneOnly = (list: Checkin[]) => list.filter(isDone)

const SHORT_LABELS: Record<string, string> = {
  giornata: 'Giornata',
  energia: 'Energia',
  lavoro: 'Lavoro',
  limiti: 'Limiti',
}
/** Nome breve della domanda per legende e tooltip. */
export const shortLabel = (q: Pick<CheckinQuestion, 'builtinKey' | 'text'>) =>
  (q.builtinKey && SHORT_LABELS[q.builtinKey]) ||
  (q.text.length > 22 ? `${q.text.slice(0, 21)}…` : q.text)
