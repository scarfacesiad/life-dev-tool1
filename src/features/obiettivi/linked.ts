import type { Goal, GoalArea, GoalLink, MonthKey } from '@/db/types'
import { addMonthsKey } from '@/lib/dates'
import { limitTone, type Tone } from '@/lib/status'
import { nameKey } from '@/features/fitness/scheda/stats'

/**
 * Motore delle "fonti dati" per gli obiettivi collegati (progressType = 'linked').
 * Il valore attuale non si salva: si calcola dai dati dell'app ogni volta che servono.
 */

export type LinkedSource = GoalLink['source']

export const LINKED_SOURCES: LinkedSource[] = [
  'money.income.month',
  'money.expense.cap.month',
  'sleep.avgHours',
  'fitness.weight',
  'fitness.caloriesDaysInTarget',
  'fitness.workoutsPerWeek',
  'fitness.exerciseLoad',
  'fitness.runKm',
  'fitness.longestRun',
]

export interface SourceMeta {
  label: string
  /** Testo breve per card e dettaglio. */
  describe: (link: GoalLink) => string
  unit: string
  area: GoalArea
  monthly: boolean
  defaultTitle: string
  targetLabel: string
  placeholder: string
  /**
   * Il progresso parte da un valore iniziale salvato nell'obiettivo (peso, carico), non da 0.
   * Funziona anche in discesa: partenza 85 kg → target 78 kg.
   */
  usesStart: boolean
  /** Valori interi (giorni, allenamenti). */
  integer: boolean
}

export const SOURCE_META: Record<LinkedSource, SourceMeta> = {
  'money.income.month': {
    label: 'Entrate del mese',
    describe: () => 'Letto da Money: entrate del mese',
    unit: '€',
    area: 'money',
    monthly: true,
    defaultTitle: 'Entrate mensili',
    targetLabel: 'Entrate da raggiungere ogni mese (€)',
    placeholder: '1.500',
    usesStart: false,
    integer: false,
  },
  'money.expense.cap.month': {
    label: 'Tetto uscite del mese',
    describe: () => 'Letto da Money: uscite del mese',
    unit: '€',
    area: 'money',
    monthly: true,
    defaultTitle: 'Tetto uscite mensile',
    targetLabel: 'Massimo da spendere ogni mese (€)',
    placeholder: '1.500',
    usesStart: false,
    integer: false,
  },
  'sleep.avgHours': {
    label: 'Ore di sonno medie',
    describe: (l) =>
      `Letto da Sonno: media degli ultimi ${l.source === 'sleep.avgHours' ? l.days : 7} giorni`,
    unit: 'h',
    area: 'sonno',
    monthly: false,
    defaultTitle: 'Dormire di più',
    targetLabel: 'Ore medie da raggiungere',
    placeholder: '7,5',
    usesStart: false,
    integer: false,
  },
  'fitness.weight': {
    label: 'Peso',
    describe: () => 'Letto da Fitness: ultima pesata',
    unit: 'kg',
    area: 'fitness',
    monthly: false,
    defaultTitle: 'Arrivare al peso obiettivo',
    targetLabel: 'Peso da raggiungere (kg)',
    placeholder: '75',
    usesStart: true,
    integer: false,
  },
  'fitness.caloriesDaysInTarget': {
    label: 'Giorni nelle calorie',
    describe: () => 'Letto da Alimentazione: giorni entro il target negli ultimi 7 giorni conclusi',
    unit: 'giorni',
    area: 'fitness',
    monthly: false,
    defaultTitle: 'Stare nelle calorie',
    targetLabel: 'Giorni entro il target su 7',
    placeholder: '6',
    usesStart: false,
    integer: true,
  },
  'fitness.workoutsPerWeek': {
    label: 'Allenamenti a settimana',
    describe: () => 'Letto da Scheda: allenamenti completati questa settimana (lun–dom)',
    unit: 'allenamenti',
    area: 'fitness',
    monthly: false,
    defaultTitle: 'Allenarmi ogni settimana',
    targetLabel: 'Allenamenti da fare in una settimana',
    placeholder: '4',
    usesStart: false,
    integer: true,
  },
  'fitness.exerciseLoad': {
    label: 'Carico su un esercizio',
    describe: (l) =>
      `Letto da Scheda: carico massimo su ${l.source === 'fitness.exerciseLoad' ? `"${l.exerciseName}"` : 'un esercizio'}`,
    unit: 'kg',
    area: 'fitness',
    monthly: false,
    defaultTitle: 'Aumentare il carico',
    targetLabel: 'Carico da raggiungere (kg)',
    placeholder: '100',
    usesStart: true,
    integer: false,
  },
  'fitness.runKm': {
    label: 'Km di corsa',
    describe: (l) =>
      `Letto da Corsa: km ${l.source === 'fitness.runKm' && l.period === 'month' ? 'di questo mese' : 'di questa settimana (lun–dom)'}`,
    unit: 'km',
    area: 'fitness',
    monthly: false,
    defaultTitle: 'Correre di più',
    targetLabel: 'Km da correre',
    placeholder: '20',
    usesStart: false,
    integer: false,
  },
  'fitness.longestRun': {
    label: 'Corsa più lunga',
    describe: () => 'Letto da Corsa: la corsa singola più lunga',
    unit: 'km',
    area: 'fitness',
    monthly: false,
    defaultTitle: 'Correre 10 km di fila',
    targetLabel: 'Km da correre in una volta',
    placeholder: '10',
    usesStart: false,
    integer: false,
  },
}

export const isKnownSource = (s: string): s is LinkedSource =>
  (LINKED_SOURCES as string[]).includes(s)

export interface LinkOptions {
  days?: number
  period?: 'week' | 'month'
  exerciseName?: string
}

export function linkFor(source: LinkedSource, o: LinkOptions = {}): GoalLink {
  switch (source) {
    case 'sleep.avgHours':
      return { source, days: o.days ?? 7 }
    case 'fitness.caloriesDaysInTarget':
      return { source, period: 'week' }
    case 'fitness.exerciseLoad':
      return { source, exerciseName: (o.exerciseName ?? '').trim() }
    case 'fitness.runKm':
      return { source, period: o.period ?? 'week' }
    default:
      return { source }
  }
}

/** Dati di Fitness già aggregati per le fonti. */
export interface FitnessData {
  /** Ultima pesata (kg). */
  weightKg: number | null
  /** Giorni entro il target negli ultimi 7 conclusi; null senza profilo calorico. */
  caloriesDaysInTarget: number | null
  /** Allenamenti completati nella settimana lun–dom di oggi. */
  workoutsThisWeek: number
  /** Carico massimo per esercizio (chiave `nameKey`). */
  exerciseLoads: Record<string, number>
  runKmWeek: number
  runKmMonth: number
  longestRunKm: number | null
}

export const NO_FITNESS: FitnessData = {
  weightKg: null,
  caloriesDaysInTarget: null,
  workoutsThisWeek: 0,
  exerciseLoads: {},
  runKmWeek: 0,
  runKmMonth: 0,
  longestRunKm: null,
}

/** Dati dell'app che servono alle fonti, già aggregati. */
export interface LinkedData {
  month: MonthKey
  /** Centesimi del mese corrente. */
  income: number
  expense: number
  /** Media ore di sonno per finestra di giorni (7, 30…), null se nessuna notte. */
  sleepAvgHours: Record<number, number | null>
  fitness: FitnessData
}

export const isCap = (g: Pick<Goal, 'progressType' | 'link'>) =>
  g.progressType === 'linked' && g.link?.source === 'money.expense.cap.month'

export const isMonthlyMoney = (g: Pick<Goal, 'progressType' | 'link'>) =>
  g.progressType === 'linked' &&
  (g.link?.source === 'money.income.month' || g.link?.source === 'money.expense.cap.month')

const round2 = (n: number) => Math.round(n * 100) / 100

/** Valore attuale della fonte (€ per Money, ore per Sonno, kg/km/giorni per Fitness). */
export function linkedValue(link: GoalLink | null, data: LinkedData): number | null {
  if (!link) return null
  switch (link.source) {
    case 'money.income.month':
      return data.income / 100
    case 'money.expense.cap.month':
      return data.expense / 100
    case 'sleep.avgHours': {
      const v = data.sleepAvgHours[link.days]
      return v == null ? null : round2(v)
    }
    case 'fitness.weight':
      return data.fitness.weightKg
    case 'fitness.caloriesDaysInTarget':
      return data.fitness.caloriesDaysInTarget
    case 'fitness.workoutsPerWeek':
      return data.fitness.workoutsThisWeek
    case 'fitness.exerciseLoad':
      return data.fitness.exerciseLoads[nameKey(link.exerciseName)] ?? null
    case 'fitness.runKm':
      return round2(link.period === 'month' ? data.fitness.runKmMonth : data.fitness.runKmWeek)
    case 'fitness.longestRun':
      return data.fitness.longestRunKm == null ? null : round2(data.fitness.longestRunKm)
    default:
      return null
  }
}

/**
 * Riempie `currentValue` degli obiettivi collegati con il valore della fonte. `startValue` è 0,
 * tranne per le fonti con una partenza salvata (peso, carico): lì resta quella dell'obiettivo.
 */
export function hydrateGoals(goals: Goal[], data: LinkedData): Goal[] {
  return goals.map((g) => {
    if (g.progressType !== 'linked') return g
    const currentValue = linkedValue(g.link, data)
    const src = g.link?.source
    const withStart = src && isKnownSource(src) && SOURCE_META[src].usesStart
    return {
      ...g,
      startValue: withStart ? (g.startValue ?? currentValue) : 0,
      currentValue,
    }
  })
}

/** Fonti di cui servono i dati per questi obiettivi (per non leggere tabelle inutili). */
export const sourcesOf = (goals: Goal[]) =>
  new Set(goals.filter((g) => g.progressType === 'linked' && g.link).map((g) => g.link!.source))

/** Uso del tetto 0..∞ (1 = tetto raggiunto). */
export const capUsage = (g: Pick<Goal, 'currentValue' | 'targetValue'>) =>
  g.targetValue && g.targetValue > 0 ? (g.currentValue ?? 0) / g.targetValue : 0

/** Giallo dall'80%, rosso al 100% (il tetto si considera superato già quando è pieno). */
export const capTone = (g: Pick<Goal, 'currentValue' | 'targetValue'>): Tone =>
  limitTone(g.currentValue ?? 0, g.targetValue, false)

/** Colore della barra del tetto: verde Money, giallo dall'80%, rosso al 100%. */
export const CAP_TONE_TOKEN = {
  ok: 'money',
  warn: 'warning',
  over: 'danger',
} as const satisfies Record<Tone, string>

/** Un tetto "sforato": oltre il limite (al 100% esatto è rosso ma non ancora superato). */
export const capExceeded = (g: Pick<Goal, 'currentValue' | 'targetValue'>) =>
  g.targetValue != null && (g.currentValue ?? 0) > g.targetValue

/** Mese raggiunto? Entrate: almeno il target. Tetto: non oltre il tetto. */
export function periodAchieved(link: GoalLink, value: number, target: number) {
  return link.source === 'money.expense.cap.month' ? value <= target : value >= target
}

/** Mesi chiusi ancora da registrare nello storico: dal mese di creazione al mese scorso. */
export function monthsToClose(
  startMonth: MonthKey,
  currentMonth: MonthKey,
  recorded: Set<MonthKey>,
): MonthKey[] {
  const out: MonthKey[] = []
  for (let m = startMonth; m < currentMonth; m = addMonthsKey(m, 1)) {
    if (!recorded.has(m)) out.push(m)
    if (out.length > 120) break
  }
  return out
}

export type { Tone }
