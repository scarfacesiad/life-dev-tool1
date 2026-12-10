import { db } from '@/db/db'
import { useLive, useLiveMaybe } from '@/db/hooks'
import { newId, nowIso } from '@/db/ids'
import { repos, type NewRecord } from '@/db/repo'
import { getSetting, setSetting } from '@/db/settings'
import type { DayKey, Goal, GoalPeriod, GoalStatus, GoalStep, ID, MonthKey } from '@/db/types'
import { addDaysKey, logicalDay, monthOfDay } from '@/lib/dates'
import { useToday } from '@/lib/useToday'
import { durationMin } from '@/features/sonno/stats'
import {
  capExceeded,
  hydrateGoals,
  isCap,
  isMonthlyMoney,
  linkedValue,
  monthsToClose,
  periodAchieved,
  SOURCE_META,
  type LinkedData,
  type LinkedSource,
} from './linked'

const SLEEP_WINDOWS = [7, 30]

async function monthTotals(month: MonthKey) {
  const list = await db.transactions
    .where('day')
    .between(`${month}-01`, `${month}-31`, true, true)
    .toArray()
  let income = 0
  let expense = 0
  for (const t of list) {
    if (t.type === 'income') income += t.amount
    else expense += t.amount
  }
  return { income, expense }
}

/** Legge dal DB i dati che servono alle fonti degli obiettivi collegati. */
export async function loadLinkedData(today: DayKey): Promise<LinkedData> {
  const month = monthOfDay(today)
  const { income, expense } = await monthTotals(month)
  const longest = Math.max(...SLEEP_WINDOWS)
  const nights = await db.sleepEntries
    .where('day')
    .between(addDaysKey(today, -(longest - 1)), today, true, true)
    .toArray()
  const sleepAvgHours: Record<number, number | null> = {}
  for (const days of SLEEP_WINDOWS) {
    const from = addDaysKey(today, -(days - 1))
    const inWindow = nights.filter((n) => n.day >= from)
    sleepAvgHours[days] = inWindow.length
      ? inWindow.reduce((s, n) => s + durationMin(n), 0) / inWindow.length / 60
      : null
  }
  return { month, income, expense, sleepAvgHours }
}

const NO_GOALS: Goal[] = []

/** Come useGoals, ma `undefined` finché il DB non ha risposto. */
export function useGoalsMaybe() {
  const today = useToday()
  return useLiveMaybe(
    async () => hydrateGoals(await db.goals.toArray(), await loadLinkedData(today)),
    [today],
  )
}

/** Obiettivi con il valore dei collegati già calcolato (reattivo a movimenti e notti). */
export const useGoals = () => useGoalsMaybe() ?? NO_GOALS

/** Storico dei mesi chiusi di un obiettivo ricorrente, dal più recente. */
export const useGoalPeriods = (goalId: ID) =>
  useLive(
    async () =>
      (await db.goalPeriods.where('goalId').equals(goalId).toArray()).sort((a, b) =>
        b.period.localeCompare(a.period),
      ),
    [goalId],
    [] as GoalPeriod[],
  )

/** Obiettivo Money attivo di una fonte (ce n'è al massimo uno: il tetto è globale). */
export const activeLinked = (goals: Goal[], source: LinkedSource) =>
  goals.find(
    (g) => g.status === 'active' && g.progressType === 'linked' && g.link?.source === source,
  )

export type GoalInput = Pick<
  Goal,
  | 'title'
  | 'why'
  | 'horizon'
  | 'dueDate'
  | 'area'
  | 'progressType'
  | 'steps'
  | 'startValue'
  | 'currentValue'
  | 'targetValue'
  | 'unit'
  | 'parentId'
  | 'link'
>

export const newStep = (title: string): GoalStep => ({
  id: newId(),
  title,
  done: false,
  doneAt: null,
})

export async function saveGoal(input: GoalInput, existing?: Goal): Promise<Goal> {
  const linked = input.progressType === 'linked' && input.link
  const data = {
    ...input,
    title: input.title.trim(),
    why: input.why.trim(),
    unit: input.unit.trim(),
    link: linked ? input.link : null,
    // il valore dei collegati si calcola dalla fonte, non si salva
    ...(linked ? { startValue: null, currentValue: null } : {}),
    recurrence:
      linked && SOURCE_META[input.link!.source as LinkedSource]?.monthly ? 'monthly' : null,
  } satisfies Partial<Goal>
  if (existing) {
    await repos.goals.update(existing.id, data)
    return { ...existing, ...data }
  }
  const record: NewRecord<Goal> = {
    ...data,
    status: 'active',
    completedAt: null,
    order: Date.now(),
  }
  return repos.goals.add(record)
}

export async function toggleStep(goal: Goal, stepId: ID) {
  const steps = goal.steps.map((s) =>
    s.id === stepId ? { ...s, done: !s.done, doneAt: s.done ? null : nowIso() } : s,
  )
  await repos.goals.update(goal.id, { steps })
}

export const setSteps = (goal: Goal, steps: GoalStep[]) => repos.goals.update(goal.id, { steps })

export const setCurrentValue = (goal: Goal, value: number) =>
  repos.goals.update(goal.id, { currentValue: value })

export const setStatus = (goal: Goal, status: GoalStatus) =>
  repos.goals.update(goal.id, { status, completedAt: status === 'completed' ? nowIso() : null })

/** Elimina l'obiettivo; i sotto-obiettivi restano, scollegati. Restituisce gli id scollegati. */
export async function deleteGoal(goal: Goal): Promise<ID[]> {
  const kids = await db.goals.where('parentId').equals(goal.id).toArray()
  await db.transaction('rw', db.goals, db.tombstones, async () => {
    for (const k of kids) await repos.goals.update(k.id, { parentId: null })
    await repos.goals.remove(goal.id)
  })
  return kids.map((k) => k.id)
}

export async function restoreGoal(goal: Goal, childIds: ID[]) {
  await db.transaction('rw', db.goals, db.tombstones, async () => {
    await db.goals.put(goal)
    await db.tombstones.delete(goal.id)
    for (const id of childIds) await repos.goals.update(id, { parentId: goal.id })
  })
}

/** Crea o aggiorna l'obiettivo Money (entrate o tetto) dalla sezione Money: stessa entità di Obiettivi. */
export async function saveMoneyGoal(
  source: 'money.income.month' | 'money.expense.cap.month',
  target: number,
  existing?: Goal,
): Promise<Goal> {
  if (existing) {
    await repos.goals.update(existing.id, { targetValue: target })
    return { ...existing, targetValue: target }
  }
  const meta = SOURCE_META[source]
  return saveGoal({
    title: meta.defaultTitle,
    why: '',
    horizon: 'medium',
    dueDate: null,
    area: 'money',
    progressType: 'linked',
    steps: [],
    startValue: null,
    currentValue: null,
    targetValue: target,
    unit: meta.unit,
    parentId: null,
    link: { source },
  })
}

/**
 * Registra nello storico (`goalPeriods`) i mesi chiusi degli obiettivi Money mensili:
 * valore del mese, target in vigore e se è stato raggiunto. Idempotente.
 */
export async function closeMonthlyPeriods(today: DayKey) {
  const current = monthOfDay(today)
  const goals = (await db.goals.toArray()).filter((g) => g.status === 'active' && isMonthlyMoney(g))
  for (const g of goals) {
    if (g.targetValue == null || !g.link) continue
    const recorded = new Set(
      (await db.goalPeriods.where('goalId').equals(g.id).toArray()).map((p) => p.period),
    )
    for (const month of monthsToClose(monthOfDay(logicalDay(g.createdAt)), current, recorded)) {
      const t = await monthTotals(month)
      const value = linkedValue(g.link, { month, ...t, sleepAvgHours: {} }) ?? 0
      await repos.goalPeriods.add({
        goalId: g.id,
        period: month,
        value,
        target: g.targetValue,
        achieved: periodAchieved(g.link, value, g.targetValue),
      })
    }
  }
}

let capCheck: Promise<unknown> = Promise.resolve()

/**
 * Confronta i tetti superati con quelli già notificati questo mese e restituisce quelli nuovi.
 * Se un tetto torna sotto il limite (es. spesa eliminata), al prossimo superamento si notifica di nuovo.
 * Le chiamate sono messe in fila per non mostrare due volte lo stesso avviso.
 */
export function newlyExceededCaps(goals: Goal[], month: MonthKey): Promise<Goal[]> {
  const run = capCheck.then(async () => {
    const { capOver } = await getSetting('alerts')
    const caps = goals.filter((g) => g.status === 'active' && isCap(g))
    const over = caps.filter(capExceeded)
    const fresh = over.filter((g) => capOver[g.id] !== month)
    const next: Record<string, string> = {}
    for (const g of over) next[g.id] = month
    const changed =
      Object.keys(next).length !== Object.keys(capOver).length ||
      Object.entries(next).some(([id, m]) => capOver[id] !== m)
    if (changed) await setSetting('alerts', { capOver: next })
    return fresh
  })
  capCheck = run.catch(() => undefined)
  return run
}

/** Tetti di spesa attivi superati nel mese corrente (per i badge di Money e Obiettivi). */
export function useExceededCaps() {
  const goals = useGoals()
  return goals.filter((g) => g.status === 'active' && isCap(g) && capExceeded(g))
}
