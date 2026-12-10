import Dexie, { type EntityTable } from 'dexie'
import { seedDatabase } from './seed'
import { installStamping, markRaw } from './stamp'
import type {
  Addiction,
  AddictionEvent,
  CalendarCategory,
  CalendarEvent,
  Checkin,
  CheckinQuestion,
  Exercise,
  Food,
  FoodLog,
  Goal,
  GoalPeriod,
  MealTemplate,
  MoneyCategory,
  RecurringTransaction,
  Run,
  SettingRecord,
  SleepEntry,
  Todo,
  TodoRecurrence,
  Tombstone,
  Transaction,
  WeightEntry,
  WorkoutDay,
  WorkoutPlan,
  WorkoutSession,
} from './types'

const SCHEMA_V1 = {
  settings: 'key',
  tombstones: 'id, table, deletedAt',

  addictions: 'id, order, archived',
  addictionEvents: 'id, addictionId, day, [addictionId+day], at',
  todos: 'id, day, [day+order], recurrenceId, status',
  todoRecurrences: 'id, active',

  moneyCategories: 'id, type, order',
  transactions: 'id, day, type, categoryId, descriptionKey, [type+day]',
  recurringTransactions: 'id, active',

  sleepEntries: 'id, &day',

  goals: 'id, horizon, status, area, parentId, dueDate',
  goalPeriods: 'id, goalId, [goalId+period]',

  checkinQuestions: 'id, order, builtinKey',
  checkins: 'id, &day',

  calendarCategories: 'id, order',
  events: 'id, start, end, seriesId, todoId, rrule',

  workoutPlans: 'id, active',
  workoutDays: 'id, planId, order',
  exercises: 'id, dayId, order, name',
  workoutSessions: 'id, day, dayId, startedAt',
  runs: 'id, day, km',
  foods: 'id, name, useCount, lastUsedAt',
  foodLogs: 'id, day, [day+meal], foodId',
  mealTemplates: 'id, meal',
  weights: 'id, day, at',
}

/** v2: stesso schema + indice `updatedAt` (i tombstones hanno già `deletedAt`). */
const SCHEMA_V2: Record<string, string> = Object.fromEntries(
  Object.entries(SCHEMA_V1).map(([name, spec]) => [
    name,
    name === 'tombstones' ? spec : `${spec}, updatedAt`,
  ]),
)

export class UrLifeDB extends Dexie {
  settings!: EntityTable<SettingRecord, 'key'>
  tombstones!: EntityTable<Tombstone, 'id'>

  addictions!: EntityTable<Addiction, 'id'>
  addictionEvents!: EntityTable<AddictionEvent, 'id'>
  todos!: EntityTable<Todo, 'id'>
  todoRecurrences!: EntityTable<TodoRecurrence, 'id'>

  moneyCategories!: EntityTable<MoneyCategory, 'id'>
  transactions!: EntityTable<Transaction, 'id'>
  recurringTransactions!: EntityTable<RecurringTransaction, 'id'>

  sleepEntries!: EntityTable<SleepEntry, 'id'>

  goals!: EntityTable<Goal, 'id'>
  goalPeriods!: EntityTable<GoalPeriod, 'id'>

  checkinQuestions!: EntityTable<CheckinQuestion, 'id'>
  checkins!: EntityTable<Checkin, 'id'>

  calendarCategories!: EntityTable<CalendarCategory, 'id'>
  events!: EntityTable<CalendarEvent, 'id'>

  workoutPlans!: EntityTable<WorkoutPlan, 'id'>
  workoutDays!: EntityTable<WorkoutDay, 'id'>
  exercises!: EntityTable<Exercise, 'id'>
  workoutSessions!: EntityTable<WorkoutSession, 'id'>
  runs!: EntityTable<Run, 'id'>
  foods!: EntityTable<Food, 'id'>
  foodLogs!: EntityTable<FoodLog, 'id'>
  mealTemplates!: EntityTable<MealTemplate, 'id'>
  weights!: EntityTable<WeightEntry, 'id'>

  constructor(name = 'urlife') {
    super(name)
    this.version(1).stores(SCHEMA_V1)
    // v2: indice `updatedAt` su ogni tabella, per trovare in fretta cosa sincronizzare
    this.version(2).stores(SCHEMA_V2)

    installStamping(this)

    this.on('populate', (tx) => {
      // Esegue il seed dentro la transazione di creazione del database, senza "timbro":
      // i dati iniziali tengono SEED_UPDATED_AT (vedi seed.ts).
      markRaw(tx)
      return seedDatabase(tx.db as UrLifeDB)
    })
  }
}

export const db = new UrLifeDB()

/** Nomi delle tabelle di dati utente (per backup/import). */
export const DATA_TABLES = db.tables.map((t) => t.name)
