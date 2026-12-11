/**
 * Modello dati di UrLife.
 *
 * Convenzioni:
 * - `id`: UUID generato dal client (pronto per una futura sync, es. Supabase).
 * - `createdAt` / `updatedAt`: ISO 8601. Le eliminazioni sono registrate in `tombstones`.
 * - `DayKey`: giorno logico "yyyy-MM-dd" (la giornata finisce alle 04:00, vedi lib/dates).
 * - Importi in **centesimi** (interi) per evitare errori di arrotondamento.
 */

export type ID = string
export type ISODateTime = string
/** "yyyy-MM-dd" */
export type DayKey = string
/** "yyyy-MM" */
export type MonthKey = string
/** 1 = lunedì … 7 = domenica (ISO) */
export type Weekday = 1 | 2 | 3 | 4 | 5 | 6 | 7

export interface BaseRecord {
  id: ID
  createdAt: ISODateTime
  updatedAt: ISODateTime
}

export interface Tombstone {
  id: ID
  table: string
  deletedAt: ISODateTime
}

export interface SettingRecord {
  key: string
  value: unknown
  updatedAt: ISODateTime
  /** Ora dell'ultima modifica di ogni campo di `value` (per unire le impostazioni tra dispositivi). */
  fields?: Record<string, ISODateTime>
}

// ---------- Personale: dipendenze ----------

export type AddictionKind = 'count' | 'time'

export interface Addiction extends BaseRecord {
  name: string
  emoji: string
  color: string
  kind: AddictionKind
  /** Limite giornaliero: pezzi (count) o minuti (time). */
  dailyLimit: number | null
  archived: boolean
  order: number
  /** Timer in corso (solo kind = time). */
  timerStartedAt: ISODateTime | null
  /** Categoria di spesa collegata (es. Sigarette) per mostrare i € del mese. */
  expenseCategoryId: ID | null
}

export interface AddictionEvent extends BaseRecord {
  addictionId: ID
  day: DayKey
  at: ISODateTime
  /** 1 per i conteggi, minuti per le dipendenze a tempo. */
  amount: number
  source: 'tap' | 'manual' | 'timer'
}

// ---------- Personale: to-do ----------

export type TodoStatus = 'open' | 'done' | 'moved'

export interface Todo extends BaseRecord {
  day: DayKey
  title: string
  status: TodoStatus
  doneAt: ISODateTime | null
  order: number
  recurrenceId: ID | null
  /** Se spostata: giorno di destinazione. */
  movedTo: DayKey | null
  /** Blocco nel calendario creato da questa to-do. */
  eventId: ID | null
}

export interface TodoRecurrence extends BaseRecord {
  title: string
  /** null = ogni giorno, altrimenti giorni della settimana. */
  weekdays: Weekday[] | null
  active: boolean
  startDay: DayKey
  order: number
  /** Giorni in cui l'istanza è stata eliminata a mano (non va rigenerata). */
  skipDays: DayKey[]
}

// ---------- Money ----------

export type TransactionType = 'income' | 'expense'

export interface MoneyCategory extends BaseRecord {
  type: TransactionType
  name: string
  color: string
  emoji: string
  order: number
  archived: boolean
}

export interface Transaction extends BaseRecord {
  type: TransactionType
  /** Centesimi, sempre positivi. */
  amount: number
  day: DayKey
  categoryId: ID
  description: string
  /** Descrizione normalizzata (minuscole, spazi singoli) per raggruppare. */
  descriptionKey: string
  recurringId: ID | null
}

export interface RecurringTransaction extends BaseRecord {
  type: TransactionType
  amount: number
  categoryId: ID
  description: string
  dayOfMonth: number
  active: boolean
  /** Ultimo mese per cui è stato confermato o saltato. */
  lastHandledMonth: MonthKey | null
}

// ---------- Sonno ----------

export interface SleepEntry extends BaseRecord {
  /** Giorno della sveglia. */
  day: DayKey
  bedtime: ISODateTime
  wakeTime: ISODateTime
  quality: 1 | 2 | 3 | 4 | 5 | null
  notes: string
}

// ---------- Obiettivi ----------

export type GoalHorizon = 'short' | 'medium' | 'long'
export type GoalArea = 'personale' | 'fitness' | 'money' | 'sonno' | 'lavoro' | 'altro'
export type GoalStatus = 'active' | 'completed' | 'abandoned'
export type GoalProgressType = 'checklist' | 'numeric' | 'linked'

export interface GoalStep {
  id: ID
  title: string
  done: boolean
  doneAt: ISODateTime | null
}

/** Sorgente dati per obiettivi collegati automaticamente. */
export type GoalLink =
  | { source: 'money.income.month' }
  | { source: 'money.expense.cap.month' }
  | { source: 'sleep.avgHours'; days: number }
  | { source: 'fitness.weight' }
  | { source: 'fitness.caloriesDaysInTarget'; period: 'week' }
  | { source: 'fitness.workoutsPerWeek' }
  | { source: 'fitness.exerciseLoad'; exerciseName: string }
  | { source: 'fitness.runKm'; period: 'week' | 'month' }
  | { source: 'fitness.longestRun' }

export interface Goal extends BaseRecord {
  title: string
  why: string
  horizon: GoalHorizon
  dueDate: DayKey | null
  area: GoalArea
  progressType: GoalProgressType
  steps: GoalStep[]
  startValue: number | null
  currentValue: number | null
  targetValue: number | null
  unit: string
  link: GoalLink | null
  parentId: ID | null
  status: GoalStatus
  completedAt: ISODateTime | null
  /** Obiettivi che si rinnovano (es. entrate mensili). */
  recurrence: 'monthly' | null
  order: number
}

/** Storico dei periodi per obiettivi ricorrenti (es. mese raggiunto/mancato). */
export interface GoalPeriod extends BaseRecord {
  goalId: ID
  period: MonthKey
  value: number
  target: number
  achieved: boolean
}

// ---------- Check-in ----------

export type CheckinAnswerType = 'scale5' | 'slider10' | 'yesno' | 'yesPartialNo' | 'text'

export interface CheckinQuestion extends BaseRecord {
  text: string
  type: CheckinAnswerType
  required: boolean
  order: number
  active: boolean
  /** Etichetta del campo testo facoltativo aggiuntivo. */
  extraTextLabel: string | null
  /** Mostra il riepilogo dipendenze di oggi sotto la domanda. */
  showAddictionSummary: boolean
  /** Chiave stabile per le domande di default (giornata, energia, lavoro, limiti, gratitudine). */
  builtinKey: string | null
  /** Mostra nel grafico (solo domande numeriche). */
  inChart: boolean
}

export interface CheckinAnswer {
  value: number | string | null
  extraText?: string
}

export interface Checkin extends BaseRecord {
  day: DayKey
  answers: Record<ID, CheckinAnswer>
  completedAt: ISODateTime | null
}

// ---------- Calendario (compatibile iCal / RFC 5545) ----------

export interface CalendarCategory extends BaseRecord {
  name: string
  color: string
  visible: boolean
  order: number
}

export interface CalendarEvent extends BaseRecord {
  title: string
  /** DTSTART / DTEND (per "tutto il giorno": inizio giorno e giorno successivo). */
  start: ISODateTime
  end: ISODateTime
  allDay: boolean
  categoryId: ID | null
  description: string
  /** RRULE senza prefisso, es. "FREQ=WEEKLY;BYDAY=MO,WE". */
  rrule: string | null
  /** EXDATE: inizi delle occorrenze escluse (ISO). */
  exdates: ISODateTime[]
  /** RECURRENCE-ID: per le eccezioni modificate, id della serie e inizio originale. */
  seriesId: ID | null
  originalStart: ISODateTime | null
  todoId: ID | null
  workoutSessionId: ID | null
}

// ---------- Fitness ----------

export interface WorkoutPlan extends BaseRecord {
  name: string
  active: boolean
  archivedAt: ISODateTime | null
}

export interface WorkoutDay extends BaseRecord {
  planId: ID
  name: string
  weekdays: Weekday[]
  order: number
}

export interface Exercise extends BaseRecord {
  dayId: ID
  name: string
  sets: number
  repsMin: number
  repsMax: number
  weightKg: number | null
  restSec: number
  notes: string
  order: number
}

export interface SessionSet {
  exerciseId: ID
  exerciseName: string
  setIndex: number
  reps: number | null
  weightKg: number | null
  done: boolean
  /** Momento in cui la serie è stata spuntata. */
  doneAt?: ISODateTime | null
  /** Copia dei valori della scheda all'inizio della sessione (range ripetizioni, recupero). */
  repsMin?: number
  repsMax?: number
  restSec?: number
}

export interface WorkoutSession extends BaseRecord {
  day: DayKey
  planId: ID | null
  dayId: ID | null
  name: string
  startedAt: ISODateTime
  endedAt: ISODateTime | null
  sets: SessionSet[]
  eventId: ID | null
  /** Fine del recupero in corso (timer basato su timestamp, sopravvive al ricaricamento). */
  restEndsAt?: ISODateTime | null
  /** Durata totale del recupero in corso (secondi), per la barra del timer. */
  restTotalSec?: number | null
  /** Note scritte durante l'allenamento, per esercizio (id esercizio → testo). */
  notes?: Record<ID, string>
}

export interface Run extends BaseRecord {
  day: DayKey
  km: number
  durationSec: number | null
  notes: string
}

export type MealSlot = 'colazione' | 'pranzo' | 'cena' | 'spuntini'
export type FoodBasis = '100g' | 'portion'

export interface Macros {
  kcal: number
  protein: number | null
  carbs: number | null
  fat: number | null
}

export interface Food extends BaseRecord, Macros {
  name: string
  /** I valori nutrizionali sono per 100 g oppure per porzione. */
  basis: FoodBasis
  portionLabel: string
  favorite: boolean
  useCount: number
  lastUsedAt: ISODateTime | null
  /** Ultima quantità usata (g o porzioni), proposta al prossimo inserimento. Non indicizzato. */
  lastQuantity?: number | null
}

export interface FoodLog extends BaseRecord, Macros {
  day: DayKey
  meal: MealSlot
  foodId: ID | null
  name: string
  quantity: number
  unit: 'g' | 'portion'
}

export interface MealTemplateItem extends Macros {
  foodId: ID | null
  name: string
  quantity: number
  unit: 'g' | 'portion'
}

export interface MealTemplate extends BaseRecord {
  name: string
  meal: MealSlot
  items: MealTemplateItem[]
}

export interface WeightEntry extends BaseRecord {
  day: DayKey
  at: ISODateTime
  kg: number
}
