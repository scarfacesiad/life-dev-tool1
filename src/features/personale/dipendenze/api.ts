import { db } from '@/db/db'
import { useLive } from '@/db/hooks'
import { nowIso } from '@/db/ids'
import { repos } from '@/db/repo'
import type { Addiction, AddictionEvent, DayKey, ID } from '@/db/types'
import { logicalDay } from '@/lib/dates'

// ---------- Letture ----------

export function useAddictions(includeArchived = false) {
  return useLive(
    async () => {
      const all = await db.addictions.orderBy('order').toArray()
      return includeArchived ? all : all.filter((a) => !a.archived)
    },
    [includeArchived],
    [] as Addiction[],
  )
}

export function useArchivedAddictions() {
  return useLive(
    async () => (await db.addictions.orderBy('order').toArray()).filter((a) => a.archived),
    [],
    [] as Addiction[],
  )
}

/** Totale di oggi per ogni dipendenza (pezzi o minuti). */
export function useDayTotals(day: DayKey) {
  return useLive(
    async () => {
      const events = await db.addictionEvents.where('day').equals(day).toArray()
      const totals: Record<ID, number> = {}
      for (const e of events) totals[e.addictionId] = (totals[e.addictionId] ?? 0) + e.amount
      return totals
    },
    [day],
    {} as Record<ID, number>,
  )
}

export function useDayEvents(addictionId: ID | null, day: DayKey) {
  return useLive(
    async () => {
      if (!addictionId) return []
      const list = await db.addictionEvents
        .where('[addictionId+day]')
        .equals([addictionId, day])
        .toArray()
      return list.sort((a, b) => a.at.localeCompare(b.at))
    },
    [addictionId, day],
    [] as AddictionEvent[],
  )
}

// ---------- Scritture ----------

export async function addEvent(
  addictionId: ID,
  amount: number,
  at: Date = new Date(),
  source: AddictionEvent['source'] = 'tap',
) {
  return repos.addictionEvents.add({
    addictionId,
    amount,
    at: at.toISOString(),
    day: logicalDay(at),
    source,
  })
}

/** "–1": elimina l'ultimo evento del giorno. */
export async function removeLastEvent(addictionId: ID, day: DayKey) {
  const list = await db.addictionEvents
    .where('[addictionId+day]')
    .equals([addictionId, day])
    .toArray()
  if (!list.length) return
  list.sort((a, b) => a.at.localeCompare(b.at))
  await repos.addictionEvents.remove(list[list.length - 1].id)
}

export async function startTimer(addiction: Addiction) {
  await repos.addictions.update(addiction.id, { timerStartedAt: nowIso() })
}

/** Ferma il timer e salva i minuti trascorsi (minimo 1). */
export async function stopTimer(addiction: Addiction) {
  if (!addiction.timerStartedAt) return 0
  const start = new Date(addiction.timerStartedAt)
  const minutes = Math.max(1, Math.round((Date.now() - start.getTime()) / 60000))
  await db.transaction('rw', db.addictions, db.addictionEvents, async () => {
    await repos.addictions.update(addiction.id, { timerStartedAt: null })
    await repos.addictionEvents.add({
      addictionId: addiction.id,
      amount: minutes,
      at: start.toISOString(),
      day: logicalDay(start),
      source: 'timer',
    })
  })
  return minutes
}

export async function saveAddiction(
  data: Pick<Addiction, 'name' | 'emoji' | 'color' | 'kind' | 'dailyLimit'> &
    Partial<Pick<Addiction, 'expenseCategoryId'>>,
  existing?: Addiction,
) {
  if (existing) {
    await repos.addictions.update(existing.id, data)
    return existing.id
  }
  const last = await db.addictions.orderBy('order').last()
  const rec = await repos.addictions.add({
    ...data,
    order: (last?.order ?? -1) + 1,
    archived: false,
    timerStartedAt: null,
    expenseCategoryId: data.expenseCategoryId ?? null,
  })
  return rec.id
}

export async function setArchived(addiction: Addiction, archived: boolean) {
  await repos.addictions.update(addiction.id, { archived, timerStartedAt: null })
}

/** Elimina la dipendenza e tutti i suoi dati. */
export async function deleteAddiction(id: ID) {
  const eventIds = await db.addictionEvents.where('addictionId').equals(id).primaryKeys()
  await repos.addictionEvents.remove(eventIds as ID[])
  await repos.addictions.remove(id)
}

export async function reorderAddictions(ids: ID[]) {
  await db.transaction('rw', db.addictions, async () => {
    for (const [order, id] of ids.entries()) await repos.addictions.update(id, { order })
  })
}

// ---------- Formattazione ----------

export function formatAmount(a: Pick<Addiction, 'kind'>, amount: number) {
  if (a.kind === 'count') return String(amount)
  const h = Math.floor(amount / 60)
  const m = Math.round(amount % 60)
  return h ? `${h}h ${String(m).padStart(2, '0')}m` : `${m}m`
}

/** Spesa del mese nella categoria collegata (es. Sigarette), in centesimi. */
export function useMonthCategorySpend(categoryId: ID | null, month: string) {
  return useLive(
    async () => {
      if (!categoryId) return 0
      const list = await db.transactions.where('categoryId').equals(categoryId).toArray()
      return list
        .filter((t) => t.type === 'expense' && t.day.startsWith(month))
        .reduce((s, t) => s + t.amount, 0)
    },
    [categoryId, month],
    0,
  )
}
