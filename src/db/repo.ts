import type { Table } from 'dexie'
import { db } from './db'
import { newId, nowIso } from './ids'
import type { BaseRecord, ID } from './types'

export type NewRecord<T extends BaseRecord> = Omit<T, 'id' | 'createdAt' | 'updatedAt'> & {
  id?: ID
}

/**
 * Repository generico: tutte le scritture passano da qui, così una futura sync
 * (es. Supabase) può agganciarsi a updatedAt + tombstones senza toccare le pagine.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function createRepo<T extends BaseRecord>(table: Table<T, ID, any>) {
  return {
    table,

    build(data: NewRecord<T>): T {
      const now = nowIso()
      return { ...data, id: data.id ?? newId(), createdAt: now, updatedAt: now } as T
    },

    async add(data: NewRecord<T>): Promise<T> {
      const record = this.build(data)
      await table.add(record)
      return record
    },

    async bulkAdd(items: NewRecord<T>[]): Promise<T[]> {
      const records = items.map((d) => this.build(d))
      await table.bulkAdd(records)
      return records
    },

    async update(id: ID, patch: Partial<Omit<T, 'id' | 'createdAt'>>): Promise<void> {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      await table.update(id, { ...patch, updatedAt: nowIso() } as any)
    },

    async put(record: T): Promise<void> {
      await table.put({ ...record, updatedAt: nowIso() })
    },

    get: (id: ID) => table.get(id),

    async remove(id: ID | ID[]): Promise<void> {
      const ids = Array.isArray(id) ? id : [id]
      if (!ids.length) return
      const deletedAt = nowIso()
      await db.transaction('rw', table, db.tombstones, async () => {
        await table.bulkDelete(ids)
        await db.tombstones.bulkPut(ids.map((i) => ({ id: i, table: table.name, deletedAt })))
      })
    },
  }
}

export const repos = {
  addictions: createRepo(db.addictions),
  addictionEvents: createRepo(db.addictionEvents),
  todos: createRepo(db.todos),
  todoRecurrences: createRepo(db.todoRecurrences),
  moneyCategories: createRepo(db.moneyCategories),
  transactions: createRepo(db.transactions),
  recurringTransactions: createRepo(db.recurringTransactions),
  sleepEntries: createRepo(db.sleepEntries),
  goals: createRepo(db.goals),
  goalPeriods: createRepo(db.goalPeriods),
  checkinQuestions: createRepo(db.checkinQuestions),
  checkins: createRepo(db.checkins),
  calendarCategories: createRepo(db.calendarCategories),
  events: createRepo(db.events),
  workoutPlans: createRepo(db.workoutPlans),
  workoutDays: createRepo(db.workoutDays),
  exercises: createRepo(db.exercises),
  workoutSessions: createRepo(db.workoutSessions),
  runs: createRepo(db.runs),
  foods: createRepo(db.foods),
  foodLogs: createRepo(db.foodLogs),
  mealTemplates: createRepo(db.mealTemplates),
  weights: createRepo(db.weights),
}
