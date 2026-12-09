import type { Addiction, AddictionEvent, DayKey } from '@/db/types'
import { addDaysKey, diffDays, logicalDay, rangeKeys } from '@/lib/dates'
import { percentChange } from '@/lib/numbers'

export interface DayTotal {
  day: DayKey
  total: number
}

export function totalsByDay(events: Pick<AddictionEvent, 'day' | 'amount'>[]) {
  const map = new Map<DayKey, number>()
  for (const e of events) map.set(e.day, (map.get(e.day) ?? 0) + e.amount)
  return map
}

/** Serie giornaliera degli ultimi `n` giorni fino a `today` incluso (giorni vuoti = 0). */
export function dailySeries(totals: Map<DayKey, number>, today: DayKey, n: number): DayTotal[] {
  return rangeKeys(addDaysKey(today, -(n - 1)), today).map((day) => ({ day, total: totals.get(day) ?? 0 }))
}

/** Primo giorno tracciato: creazione della dipendenza o primo evento, se precedente. */
export function firstTrackedDay(addiction: Pick<Addiction, 'createdAt'>, totals: Map<DayKey, number>) {
  let first = logicalDay(addiction.createdAt)
  for (const d of totals.keys()) if (d < first) first = d
  return first
}

/** Media giornaliera sul periodo, contando solo i giorni da quando la tracci. */
export function dailyAverage(series: DayTotal[], firstDay: DayKey) {
  const valid = series.filter((s) => s.day >= firstDay)
  if (!valid.length) return 0
  return valid.reduce((s, d) => s + d.total, 0) / valid.length
}

/** Ultimi 7 giorni vs 7 precedenti. */
export function weekComparison(totals: Map<DayKey, number>, today: DayKey) {
  const sum = (from: number, to: number) =>
    rangeKeys(addDaysKey(today, from), addDaysKey(today, to)).reduce((s, d) => s + (totals.get(d) ?? 0), 0)
  const current = sum(-6, 0)
  const previous = sum(-13, -7)
  return { current, previous, change: percentChange(current, previous) }
}

/**
 * Giorni consecutivi "ok" fino a oggi: totale ≤ limite (o zero se non c'è limite).
 * Oggi conta solo se è ancora ok; i giorni prima del tracciamento non contano.
 */
export function streakUnderLimit(
  totals: Map<DayKey, number>,
  limit: number | null,
  today: DayKey,
  firstDay: DayKey,
) {
  const ok = (d: DayKey) => {
    const t = totals.get(d) ?? 0
    return limit == null ? t === 0 : t <= limit
  }
  let streak = 0
  let d = today
  const maxDays = diffDays(today, firstDay) + 1
  while (streak < maxDays && ok(d)) {
    streak++
    d = addDaysKey(d, -1)
  }
  return streak
}

/** Record di giorni consecutivi ok (miglior streak di sempre). */
export function bestStreak(totals: Map<DayKey, number>, limit: number | null, today: DayKey, firstDay: DayKey) {
  let best = 0
  let cur = 0
  for (const d of rangeKeys(firstDay, today)) {
    const t = totals.get(d) ?? 0
    const ok = limit == null ? t === 0 : t <= limit
    cur = ok ? cur + 1 : 0
    best = Math.max(best, cur)
  }
  return best
}
