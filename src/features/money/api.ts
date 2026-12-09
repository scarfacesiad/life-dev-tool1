import { db } from '@/db/db'
import { useLive } from '@/db/hooks'
import { repos } from '@/db/repo'
import type {
  DayKey,
  ID,
  MoneyCategory,
  MonthKey,
  RecurringTransaction,
  Transaction,
  TransactionType,
} from '@/db/types'
import { monthDaysKeys, monthOfDay } from '@/lib/dates'
import { normalizeDescription } from '@/lib/money'
import { SWATCHES } from '@/lib/swatches'

// ---------- Letture ----------

/** Categorie (uscite) o fonti (entrate) attive, in ordine. */
export function useMoneyCategories(includeArchived = false) {
  return useLive(
    async () => {
      const all = await db.moneyCategories.orderBy('order').toArray()
      return includeArchived ? all : all.filter((c) => !c.archived)
    },
    [includeArchived],
    [] as MoneyCategory[],
  )
}

/** Movimenti di un mese, dal più recente. */
export function useMonthTransactions(month: MonthKey) {
  return useLive(
    async () => {
      const list = await db.transactions
        .where('day')
        .between(`${month}-01`, `${month}-31`, true, true)
        .toArray()
      return sortTransactions(list)
    },
    [month],
    [] as Transaction[],
  )
}

/** Movimenti tra due giorni inclusi. */
export function useTransactionsBetween(from: DayKey, to: DayKey) {
  return useLive(
    () => db.transactions.where('day').between(from, to, true, true).toArray(),
    [from, to],
    [] as Transaction[],
  )
}

/** Tutti i movimenti di un tipo (per i suggerimenti delle descrizioni). */
export function useTransactionsOfType(type: TransactionType) {
  return useLive(
    () => db.transactions.where('type').equals(type).toArray(),
    [type],
    [] as Transaction[],
  )
}

export function useRecurringTransactions() {
  return useLive(
    async () =>
      (await db.recurringTransactions.toArray()).sort((a, b) => a.dayOfMonth - b.dayOfMonth),
    [],
    [] as RecurringTransaction[],
  )
}

// ---------- Logica pura ----------

export function sortTransactions(list: Transaction[]) {
  return [...list].sort(
    (a, b) => b.day.localeCompare(a.day) || b.createdAt.localeCompare(a.createdAt),
  )
}

export interface DescriptionSuggestion {
  key: string
  /** Testo come è stato scritto l'ultima volta. */
  description: string
  count: number
  lastDay: DayKey
  /** Categoria usata più di recente con questa descrizione. */
  categoryId: ID
}

/** Raggruppa le descrizioni già usate (per descrizione normalizzata). */
export function buildDescriptionIndex(list: Transaction[]): DescriptionSuggestion[] {
  const map = new Map<string, DescriptionSuggestion & { lastCreated: string }>()
  for (const t of list) {
    const key = t.descriptionKey || normalizeDescription(t.description)
    if (!key) continue
    const cur = map.get(key)
    const isNewer =
      !cur || t.day > cur.lastDay || (t.day === cur.lastDay && t.createdAt > cur.lastCreated)
    if (!cur) {
      map.set(key, {
        key,
        description: t.description.trim(),
        count: 1,
        lastDay: t.day,
        lastCreated: t.createdAt,
        categoryId: t.categoryId,
      })
    } else {
      cur.count++
      if (isNewer) {
        cur.description = t.description.trim()
        cur.lastDay = t.day
        cur.lastCreated = t.createdAt
        cur.categoryId = t.categoryId
      }
    }
  }
  return [...map.values()]
    .map((s): DescriptionSuggestion => ({
      key: s.key,
      description: s.description,
      count: s.count,
      lastDay: s.lastDay,
      categoryId: s.categoryId,
    }))
    .sort((a, b) => b.count - a.count || b.lastDay.localeCompare(a.lastDay))
}

/**
 * Suggerimenti per il testo digitato: prima quelli che iniziano con il testo,
 * poi quelli che lo contengono; più usati prima. Senza testo: i più frequenti.
 */
export function suggestDescriptions(index: DescriptionSuggestion[], query: string, limit = 6) {
  const q = normalizeDescription(query)
  if (!q) return index.slice(0, limit)
  const starts: DescriptionSuggestion[] = []
  const contains: DescriptionSuggestion[] = []
  for (const s of index) {
    if (s.key === q) continue
    if (s.key.startsWith(q) || s.key.split(' ').some((w) => w.startsWith(q))) starts.push(s)
    else if (s.key.includes(q)) contains.push(s)
  }
  return [...starts, ...contains].slice(0, limit)
}

export interface TransactionFilter {
  type: TransactionType | 'all'
  categoryId: ID | 'all'
}

export function filterTransactions(list: Transaction[], f: TransactionFilter) {
  return list.filter(
    (t) =>
      (f.type === 'all' || t.type === f.type) &&
      (f.categoryId === 'all' || t.categoryId === f.categoryId),
  )
}

export function totals(list: Transaction[]) {
  let income = 0
  let expense = 0
  for (const t of list) {
    if (t.type === 'income') income += t.amount
    else expense += t.amount
  }
  return { income, expense, balance: income - expense }
}

/** Raggruppa per giorno (lista già ordinata dal più recente). */
export function groupByDay(list: Transaction[]) {
  const groups: Array<{ day: DayKey; items: Transaction[]; net: number }> = []
  for (const t of list) {
    let g = groups[groups.length - 1]
    if (!g || g.day !== t.day) {
      g = { day: t.day, items: [], net: 0 }
      groups.push(g)
    }
    g.items.push(t)
    g.net += t.type === 'income' ? t.amount : -t.amount
  }
  return groups
}

/** Giorno del mese in cui cade una ricorrenza (es. 31 → 28 febbraio). */
export function recurringDayInMonth(dayOfMonth: number, month: MonthKey): DayKey {
  const days = monthDaysKeys(month)
  return days[Math.min(dayOfMonth, days.length) - 1]
}

/** Ricorrenze da confermare oggi: attive, scadute nel mese corrente e non ancora gestite. */
export function dueRecurring(list: RecurringTransaction[], today: DayKey) {
  const month = monthOfDay(today)
  return list.filter(
    (r) =>
      r.active &&
      (r.lastHandledMonth == null || r.lastHandledMonth < month) &&
      recurringDayInMonth(r.dayOfMonth, month) <= today,
  )
}

// ---------- Scritture ----------

export interface TransactionInput {
  type: TransactionType
  amount: number
  day: DayKey
  categoryId: ID
  description: string
}

export async function saveTransaction(input: TransactionInput, existing?: Transaction) {
  const data = {
    ...input,
    description: input.description.trim(),
    descriptionKey: normalizeDescription(input.description),
  }
  if (existing) {
    await repos.transactions.update(existing.id, data)
    return { ...existing, ...data }
  }
  return repos.transactions.add({ ...data, recurringId: null })
}

export const deleteTransaction = (t: Transaction) => repos.transactions.remove(t.id)

/** Ripristina un movimento appena eliminato (annulla). */
export async function restoreTransaction(t: Transaction) {
  await db.transaction('rw', db.transactions, db.tombstones, async () => {
    await db.transactions.put(t)
    await db.tombstones.delete(t.id)
  })
}

export async function addCategory(
  type: TransactionType,
  name: string,
  emoji: string,
  color?: string,
) {
  const all = await db.moneyCategories.toArray()
  const sameType = all.filter((c) => c.type === type)
  const existing = sameType.find((c) => c.name.trim().toLowerCase() === name.trim().toLowerCase())
  if (existing) {
    if (existing.archived) await repos.moneyCategories.update(existing.id, { archived: false })
    return existing
  }
  const used = new Set(sameType.map((c) => c.color.toUpperCase()))
  return repos.moneyCategories.add({
    type,
    name: name.trim(),
    emoji: emoji || (type === 'income' ? '💰' : '🏷️'),
    color: color ?? SWATCHES.find((c) => !used.has(c)) ?? SWATCHES[all.length % SWATCHES.length],
    order: Math.max(-1, ...sameType.map((c) => c.order)) + 1,
    archived: false,
  })
}

export interface RecurringInput {
  type: TransactionType
  amount: number
  categoryId: ID
  description: string
  dayOfMonth: number
}

export async function saveRecurring(
  input: RecurringInput,
  existing?: RecurringTransaction,
  handledMonth: MonthKey | null = null,
) {
  const data = { ...input, description: input.description.trim() }
  if (existing) return repos.recurringTransactions.update(existing.id, data)
  return repos.recurringTransactions.add({ ...data, active: true, lastHandledMonth: handledMonth })
}

export const setRecurringActive = (r: RecurringTransaction, active: boolean) =>
  repos.recurringTransactions.update(r.id, { active })

/** Elimina la ricorrenza; i movimenti già registrati restano e vengono scollegati. */
export async function deleteRecurring(r: RecurringTransaction) {
  await db.transaction('rw', db.transactions, db.recurringTransactions, db.tombstones, async () => {
    const linked = await db.transactions.filter((t) => t.recurringId === r.id).toArray()
    for (const t of linked) await repos.transactions.update(t.id, { recurringId: null })
    await repos.recurringTransactions.remove(r.id)
  })
}

/** Registra il movimento della ricorrenza per il mese di `today`. */
export async function confirmRecurring(r: RecurringTransaction, today: DayKey, amount = r.amount) {
  const month = monthOfDay(today)
  await db.transaction('rw', db.transactions, db.recurringTransactions, async () => {
    await repos.transactions.add({
      type: r.type,
      amount,
      day: recurringDayInMonth(r.dayOfMonth, month),
      categoryId: r.categoryId,
      description: r.description,
      descriptionKey: normalizeDescription(r.description),
      recurringId: r.id,
    })
    await repos.recurringTransactions.update(r.id, { lastHandledMonth: month })
  })
}

/** Salta la ricorrenza per il mese di `today` (non registra nulla). */
export const skipRecurring = (r: RecurringTransaction, today: DayKey) =>
  repos.recurringTransactions.update(r.id, { lastHandledMonth: monthOfDay(today) })
