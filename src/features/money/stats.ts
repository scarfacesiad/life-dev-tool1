import type { DayKey, ID, MonthKey, Transaction, TransactionType } from '@/db/types'
import { addDaysKey, addMonthsKey, weekStartKey } from '@/lib/dates'
import { percentChange } from '@/lib/numbers'
import { normalizeDescription } from '@/lib/money'

export interface CategoryAmount {
  categoryId: ID
  amount: number
  count: number
}

/** Somma per categoria/fonte di un tipo, dalla più alta. */
export function byCategory(list: Transaction[], type: TransactionType): CategoryAmount[] {
  const map = new Map<ID, CategoryAmount>()
  for (const t of list) {
    if (t.type !== type) continue
    const cur = map.get(t.categoryId) ?? { categoryId: t.categoryId, amount: 0, count: 0 }
    cur.amount += t.amount
    cur.count++
    map.set(t.categoryId, cur)
  }
  return [...map.values()].sort((a, b) => b.amount - a.amount)
}

/** Divide la torta principale: entrate = 100%, uscite in rosso e rimasti in verde. */
export function incomeSplit(income: number, expense: number) {
  const over = expense > income
  return {
    over,
    spent: Math.min(expense, income),
    left: Math.max(0, income - expense),
    overBy: over ? expense - income : 0,
    /** Quota delle entrate spesa (può superare 1). */
    ratio: income > 0 ? expense / income : null,
  }
}

/** Entrate e uscite degli ultimi `n` mesi fino a `month` incluso (dal più vecchio). */
export function monthsSeries(list: Transaction[], month: MonthKey, n = 6) {
  const months = Array.from({ length: n }, (_, i) => addMonthsKey(month, i - n + 1))
  const rows = months.map((m) => ({ month: m, income: 0, expense: 0 }))
  const index = new Map(months.map((m, i) => [m, i]))
  for (const t of list) {
    const i = index.get(t.day.slice(0, 7))
    if (i == null) continue
    if (t.type === 'income') rows[i].income += t.amount
    else rows[i].expense += t.amount
  }
  return rows
}

// ---------- Box settimanale "Dove sono andati i soldi" ----------

export interface WeeklyInsights {
  weekStart: DayKey
  weekEnd: DayKey
  total: number
  previousTotal: number
  count: number
  biggest: Transaction | null
  frequent: { key: string; description: string; count: number; total: number } | null
  topCategory: {
    categoryId: ID
    amount: number
    previousAmount: number
    change: number | null
  } | null
}

/**
 * Analisi delle uscite della settimana (lun–dom) che contiene `day`.
 * `list` deve contenere almeno le uscite di questa settimana e della precedente.
 */
export function weeklyInsights(list: Transaction[], day: DayKey): WeeklyInsights {
  const weekStart = weekStartKey(day)
  const weekEnd = addDaysKey(weekStart, 6)
  const prevStart = addDaysKey(weekStart, -7)
  const expenses = list.filter((t) => t.type === 'expense')
  const week = expenses.filter((t) => t.day >= weekStart && t.day <= weekEnd)
  const prev = expenses.filter((t) => t.day >= prevStart && t.day < weekStart)
  const sum = (l: Transaction[]) => l.reduce((s, t) => s + t.amount, 0)

  // spesa singola più grande (a parità: la più recente)
  let biggest: Transaction | null = null
  for (const t of week) {
    if (
      !biggest ||
      t.amount > biggest.amount ||
      (t.amount === biggest.amount &&
        (t.day > biggest.day || (t.day === biggest.day && t.createdAt > biggest.createdAt)))
    )
      biggest = t
  }

  // acquisto più frequente (almeno 2 volte), per descrizione normalizzata
  const groups = new Map<
    string,
    { key: string; description: string; count: number; total: number; last: string }
  >()
  for (const t of week) {
    const key = t.descriptionKey || normalizeDescription(t.description)
    if (!key) continue
    const g = groups.get(key) ?? {
      key,
      description: t.description.trim(),
      count: 0,
      total: 0,
      last: '',
    }
    g.count++
    g.total += t.amount
    const stamp = `${t.day}${t.createdAt}`
    if (stamp > g.last) {
      g.last = stamp
      g.description = t.description.trim()
    }
    groups.set(key, g)
  }
  const best = [...groups.values()]
    .filter((g) => g.count >= 2)
    .sort((a, b) => b.count - a.count || b.total - a.total)[0]
  const frequent = best
    ? { key: best.key, description: best.description, count: best.count, total: best.total }
    : null

  // categoria con la spesa più alta + confronto con la settimana precedente
  const top = byCategory(week, 'expense')[0]
  const topCategory = top
    ? (() => {
        const previousAmount = sum(prev.filter((t) => t.categoryId === top.categoryId))
        return {
          categoryId: top.categoryId,
          amount: top.amount,
          previousAmount,
          change: percentChange(top.amount, previousAmount),
        }
      })()
    : null

  return {
    weekStart,
    weekEnd,
    total: sum(week),
    previousTotal: sum(prev),
    count: week.length,
    biggest,
    frequent,
    topCategory,
  }
}
