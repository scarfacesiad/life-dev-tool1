import type { UrLifeDB } from './db'
import { nowIso, SEED_UPDATED_AT } from './ids'
import type {
  Addiction,
  CalendarCategory,
  CheckinQuestion,
  MoneyCategory,
  TransactionType,
} from './types'

/**
 * Id **fissi** per i dati iniziali: due dispositivi appena installati creano gli stessi record
 * (stesso id) e la sincronizzazione li unisce invece di duplicarli. `updatedAt` = SEED_UPDATED_AT
 * (vale solo nelle transazioni "raw", vedi db/stamp.ts: altrimenti il timbro mette l'ora attuale,
 * come serve a "cancella tutto" con la sync attiva).
 */
const base = (id: string) => ({ id, createdAt: nowIso(), updatedAt: SEED_UPDATED_AT })

/** "Cibo" → "cibo", "Benzina/Auto" → "benzina-auto". */
const slug = (name: string) =>
  name
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')

export const DEFAULT_INCOME_CATEGORIES: Array<[string, string, string]> = [
  ['Salone Vincente', '💈', '#2E9E68'],
  ['Bonifico', '🏦', '#3F7FE8'],
  ['Contanti', '💶', '#D99A14'],
  ['Altro', '➕', '#8A8A8A'],
]

export const DEFAULT_EXPENSE_CATEGORIES: Array<[string, string, string]> = [
  ['Cibo', '🍔', '#E5603D'],
  ['Benzina/Auto', '⛽', '#3F7FE8'],
  ['Sigarette', '🚬', '#8D6E63'],
  ['Uscite/Svago', '🎉', '#B456C9'],
  ['Abbigliamento', '👕', '#1E8597'],
  ['Abbonamenti', '📺', '#5B63D9'],
  ['Casa', '🏠', '#D99A14'],
  ['Altro', '📦', '#8A8A8A'],
]

/** Colori Google Calendar: Pomodoro, Salvia, Lavanda, Banana, Grafite. */
export const DEFAULT_CALENDAR_CATEGORIES: Array<[string, string]> = [
  ['Lavoro', '#D50000'],
  ['Palestra', '#33B679'],
  ['Studio', '#7986CB'],
  ['Personale', '#F6BF26'],
  ['Riposo', '#616161'],
]

export function defaultCheckinQuestions(): CheckinQuestion[] {
  const q = (
    order: number,
    builtinKey: string,
    text: string,
    type: CheckinQuestion['type'],
    extra: Partial<CheckinQuestion> = {},
  ): CheckinQuestion => ({
    ...base(`seed-question-${builtinKey}`),
    text,
    type,
    order,
    builtinKey,
    required: false,
    active: true,
    extraTextLabel: null,
    showAddictionSummary: false,
    inChart: false,
    ...extra,
  })
  return [
    q(0, 'giornata', 'Com’è andata la giornata?', 'scale5', { required: true, inChart: true }),
    q(1, 'energia', 'Livello di energia oggi?', 'slider10', { required: true, inChart: true }),
    q(2, 'lavoro', 'Come è andata a livello lavorativo?', 'scale5', {
      required: true,
      inChart: true,
      extraTextLabel: 'Risultato principale di oggi',
    }),
    q(3, 'limiti', 'Hai rispettato i tuoi limiti oggi?', 'yesPartialNo', {
      showAddictionSummary: true,
      extraTextLabel: 'Cosa ha scatenato la voglia?',
    }),
    q(4, 'gratitudine', 'Una cosa per cui sei grato o di cui sei fiero oggi', 'text'),
  ]
}

function moneyCategories(
  type: TransactionType,
  list: Array<[string, string, string]>,
): MoneyCategory[] {
  return list.map(([name, emoji, color], order) => ({
    ...base(`seed-money-${type}-${slug(name)}`),
    type,
    name,
    emoji,
    color,
    order,
    archived: false,
  }))
}

/** Dati iniziali: eseguito alla creazione del database (e da "cancella tutto"). */
export async function seedDatabase(db: UrLifeDB) {
  await seedTables(db)
}

async function seedTables(db: UrLifeDB) {
  const income = moneyCategories('income', DEFAULT_INCOME_CATEGORIES)
  const expense = moneyCategories('expense', DEFAULT_EXPENSE_CATEGORIES)
  const cigaretteCategory = expense.find((c) => c.name === 'Sigarette')!

  const addiction = (
    order: number,
    name: string,
    emoji: string,
    color: string,
    kind: Addiction['kind'],
    dailyLimit: number | null,
    expenseCategoryId: string | null = null,
  ): Addiction => ({
    ...base(`seed-addiction-${slug(name)}`),
    name,
    emoji,
    color,
    kind,
    dailyLimit,
    order,
    archived: false,
    timerStartedAt: null,
    expenseCategoryId,
  })

  const calendarCategories: CalendarCategory[] = DEFAULT_CALENDAR_CATEGORIES.map(
    ([name, color], order) => ({
      ...base(`seed-calendar-${slug(name)}`),
      name,
      color,
      order,
      visible: true,
    }),
  )

  await db.moneyCategories.bulkAdd([...income, ...expense])
  await db.addictions.bulkAdd([
    addiction(0, 'Sigarette', '🚬', '#8D6E63', 'count', 5, cigaretteCategory.id),
    addiction(1, 'Canne', '🌿', '#33B679', 'count', null),
    addiction(2, 'Scrolling telefono', '📱', '#3F7FE8', 'time', 120),
    addiction(3, 'PlayStation', '🎮', '#5B63D9', 'time', 60),
  ])
  await db.calendarCategories.bulkAdd(calendarCategories)
  await db.checkinQuestions.bulkAdd(defaultCheckinQuestions())
  await db.settings.put({
    key: 'calendar',
    value: { addWorkoutsAutomatically: false, defaultCategoryId: calendarCategories[0].id },
    updatedAt: SEED_UPDATED_AT,
  })
}
