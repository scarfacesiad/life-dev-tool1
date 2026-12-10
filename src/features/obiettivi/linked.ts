import type { Goal, GoalArea, GoalLink, MonthKey } from '@/db/types'
import { addMonthsKey } from '@/lib/dates'
import { limitTone, type Tone } from '@/lib/status'

/**
 * Motore delle "fonti dati" per gli obiettivi collegati (progressType = 'linked').
 * Il valore attuale non si salva: si calcola dai dati dell'app ogni volta che servono.
 */

/** Fonti disponibili adesso (le fonti Fitness arrivano nei Blocchi 16–19). */
export type LinkedSource = 'money.income.month' | 'money.expense.cap.month' | 'sleep.avgHours'

export const LINKED_SOURCES: LinkedSource[] = [
  'money.income.month',
  'money.expense.cap.month',
  'sleep.avgHours',
]

export const SOURCE_META: Record<
  LinkedSource,
  {
    label: string
    /** Testo breve per card e dettaglio. */
    describe: (link: GoalLink) => string
    unit: string
    area: GoalArea
    monthly: boolean
    defaultTitle: string
    targetLabel: string
  }
> = {
  'money.income.month': {
    label: 'Entrate del mese',
    describe: () => 'Letto da Money: entrate del mese',
    unit: '€',
    area: 'money',
    monthly: true,
    defaultTitle: 'Entrate mensili',
    targetLabel: 'Entrate da raggiungere ogni mese (€)',
  },
  'money.expense.cap.month': {
    label: 'Tetto uscite del mese',
    describe: () => 'Letto da Money: uscite del mese',
    unit: '€',
    area: 'money',
    monthly: true,
    defaultTitle: 'Tetto uscite mensile',
    targetLabel: 'Massimo da spendere ogni mese (€)',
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
  },
}

export const isKnownSource = (s: string): s is LinkedSource =>
  (LINKED_SOURCES as string[]).includes(s)

export const linkFor = (source: LinkedSource, days = 7): GoalLink =>
  source === 'sleep.avgHours' ? { source, days } : { source }

/** Dati dell'app che servono alle fonti, già aggregati. */
export interface LinkedData {
  month: MonthKey
  /** Centesimi del mese corrente. */
  income: number
  expense: number
  /** Media ore di sonno per finestra di giorni (7, 30…), null se nessuna notte. */
  sleepAvgHours: Record<number, number | null>
}

export const isCap = (g: Pick<Goal, 'progressType' | 'link'>) =>
  g.progressType === 'linked' && g.link?.source === 'money.expense.cap.month'

export const isMonthlyMoney = (g: Pick<Goal, 'progressType' | 'link'>) =>
  g.progressType === 'linked' &&
  (g.link?.source === 'money.income.month' || g.link?.source === 'money.expense.cap.month')

const round2 = (n: number) => Math.round(n * 100) / 100

/** Valore attuale della fonte (€ per Money, ore per Sonno). */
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
    default:
      return null
  }
}

/** Riempie `currentValue` (e `startValue` = 0) degli obiettivi collegati con il valore della fonte. */
export function hydrateGoals(goals: Goal[], data: LinkedData): Goal[] {
  return goals.map((g) =>
    g.progressType === 'linked'
      ? { ...g, startValue: 0, currentValue: linkedValue(g.link, data) }
      : g,
  )
}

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
