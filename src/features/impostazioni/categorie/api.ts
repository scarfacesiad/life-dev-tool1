import { db } from '@/db/db'
import { useLive } from '@/db/hooks'
import { repos } from '@/db/repo'
import { getSetting, setSetting } from '@/db/settings'
import type { CalendarCategory, ID, MoneyCategory, TransactionType } from '@/db/types'
import { SWATCHES } from '@/lib/swatches'

export type Undo = () => Promise<void>

/** Rimette record eliminati togliendo i loro tombstone. */
async function restoreRecords<T extends { id: ID }>(
  table: 'moneyCategories' | 'calendarCategories',
  rows: T[],
) {
  await db.transaction('rw', db.table(table), db.tombstones, async () => {
    await db.table(table).bulkPut(rows)
    await db.tombstones.bulkDelete(rows.map((r) => r.id))
  })
}

const nextColor = (used: string[], n: number) => {
  const set = new Set(used.map((c) => c.toUpperCase()))
  return SWATCHES.find((c) => !set.has(c)) ?? SWATCHES[n % SWATCHES.length]
}

// ---------- Money ----------

/** Quanti movimenti e ricorrenti usano ogni categoria (per decidere se si può eliminare). */
export function useMoneyCategoryUsage() {
  return useLive(
    async () => {
      const usage: Record<ID, number> = {}
      await db.transactions.each((t) => {
        usage[t.categoryId] = (usage[t.categoryId] ?? 0) + 1
      })
      for (const r of await db.recurringTransactions.toArray())
        usage[r.categoryId] = (usage[r.categoryId] ?? 0) + 1
      return usage
    },
    [],
    {} as Record<ID, number>,
  )
}

export interface MoneyCategoryInput {
  name: string
  emoji: string
  color: string
}

export class DuplicateNameError extends Error {}

export async function saveMoneyCategory(
  type: TransactionType,
  input: MoneyCategoryInput,
  existing?: MoneyCategory,
) {
  const name = input.name.trim()
  const same = (await db.moneyCategories.where('type').equals(type).toArray()).filter(
    (c) => c.id !== existing?.id,
  )
  if (same.some((c) => c.name.trim().toLowerCase() === name.toLowerCase()))
    throw new DuplicateNameError()
  const emoji = input.emoji || (type === 'income' ? '💰' : '🏷️')
  if (existing)
    return repos.moneyCategories.update(existing.id, { name, emoji, color: input.color })
  await repos.moneyCategories.add({
    type,
    name,
    emoji,
    color: input.color,
    order: Math.max(-1, ...same.map((c) => c.order)) + 1,
    archived: false,
  })
}

export const suggestMoneyColor = (all: MoneyCategory[], type: TransactionType) => {
  const same = all.filter((c) => c.type === type)
  return nextColor(
    same.map((c) => c.color),
    same.length,
  )
}

export async function reorderMoneyCategories(ids: ID[]) {
  await db.transaction('rw', db.moneyCategories, async () => {
    for (const [order, id] of ids.entries()) await repos.moneyCategories.update(id, { order })
  })
}

export const setMoneyCategoryArchived = (c: MoneyCategory, archived: boolean) =>
  repos.moneyCategories.update(c.id, { archived })

/**
 * Elimina una categoria. Se è usata, i movimenti e le ricorrenti passano a `moveTo`
 * (stesso tipo); la dipendenza collegata (es. Sigarette) segue la categoria nuova.
 * Restituisce l'annullamento.
 */
export async function deleteMoneyCategory(c: MoneyCategory, moveTo: ID | null): Promise<Undo> {
  const txIds = (await db.transactions.where('categoryId').equals(c.id).primaryKeys()) as ID[]
  const recIds = (await db.recurringTransactions.toArray())
    .filter((r) => r.categoryId === c.id)
    .map((r) => r.id)
  const addIds = (await db.addictions.toArray())
    .filter((a) => a.expenseCategoryId === c.id)
    .map((a) => a.id)
  if ((txIds.length || recIds.length) && !moveTo)
    throw new Error('Categoria usata: scegli dove spostare i movimenti')

  await db.transaction(
    'rw',
    [db.moneyCategories, db.transactions, db.recurringTransactions, db.addictions, db.tombstones],
    async () => {
      for (const id of txIds) await repos.transactions.update(id, { categoryId: moveTo! })
      for (const id of recIds) await repos.recurringTransactions.update(id, { categoryId: moveTo! })
      for (const id of addIds) await repos.addictions.update(id, { expenseCategoryId: moveTo })
      await repos.moneyCategories.remove(c.id)
    },
  )

  return async () => {
    await restoreRecords('moneyCategories', [c])
    await db.transaction(
      'rw',
      [db.transactions, db.recurringTransactions, db.addictions],
      async () => {
        for (const id of txIds) await repos.transactions.update(id, { categoryId: c.id })
        for (const id of recIds) await repos.recurringTransactions.update(id, { categoryId: c.id })
        for (const id of addIds) await repos.addictions.update(id, { expenseCategoryId: c.id })
      },
    )
  }
}

// ---------- Calendario ----------

export function useCalendarCategoryUsage() {
  return useLive(
    async () => {
      const usage: Record<ID, number> = {}
      await db.events.each((e) => {
        if (e.categoryId) usage[e.categoryId] = (usage[e.categoryId] ?? 0) + 1
      })
      return usage
    },
    [],
    {} as Record<ID, number>,
  )
}

export async function saveCalendarCategory(
  input: { name: string; color: string },
  existing?: CalendarCategory,
) {
  const name = input.name.trim()
  const others = (await db.calendarCategories.toArray()).filter((c) => c.id !== existing?.id)
  if (others.some((c) => c.name.trim().toLowerCase() === name.toLowerCase()))
    throw new DuplicateNameError()
  if (existing) return repos.calendarCategories.update(existing.id, { name, color: input.color })
  await repos.calendarCategories.add({
    name,
    color: input.color,
    visible: true,
    order: Math.max(-1, ...others.map((c) => c.order)) + 1,
  })
}

export const suggestCalendarColor = (all: CalendarCategory[]) =>
  nextColor(
    all.map((c) => c.color),
    all.length,
  )

export async function reorderCalendarCategories(ids: ID[]) {
  await db.transaction('rw', db.calendarCategories, async () => {
    for (const [order, id] of ids.entries()) await repos.calendarCategories.update(id, { order })
  })
}

/**
 * Elimina una categoria del calendario: gli eventi passano a `moveTo`
 * (o restano senza categoria, in blu). Se era la predefinita, lo diventa `moveTo`.
 */
export async function deleteCalendarCategory(
  c: CalendarCategory,
  moveTo: ID | null,
): Promise<Undo> {
  const eventIds = (await db.events.toArray()).filter((e) => e.categoryId === c.id).map((e) => e.id)
  const cal = await getSetting('calendar')
  const wasDefault = cal.defaultCategoryId === c.id

  await db.transaction(
    'rw',
    [db.calendarCategories, db.events, db.tombstones, db.settings],
    async () => {
      for (const id of eventIds) await repos.events.update(id, { categoryId: moveTo })
      await repos.calendarCategories.remove(c.id)
      if (wasDefault) await setSetting('calendar', { defaultCategoryId: moveTo })
    },
  )

  return async () => {
    await restoreRecords('calendarCategories', [c])
    await db.transaction('rw', [db.events, db.settings], async () => {
      for (const id of eventIds) await repos.events.update(id, { categoryId: c.id })
      if (wasDefault) await setSetting('calendar', { defaultCategoryId: c.id })
    })
  }
}
