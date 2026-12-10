import { db } from '@/db/db'
import { repos } from '@/db/repo'
import type { Goal } from '@/db/types'
import {
  closeMonthlyPeriods,
  loadFitnessData,
  loadLinkedData,
  newlyExceededCaps,
  saveGoal,
  saveMoneyGoal,
} from './api'
import { setSetting } from '@/db/settings'
import {
  capExceeded,
  capTone,
  hydrateGoals,
  linkedValue,
  monthsToClose,
  NO_FITNESS,
  periodAchieved,
  type LinkedData,
} from './linked'
import { goalProgress, childrenMap, ownProgress } from './stats'
import { progressText } from './format'

beforeEach(async () => {
  await db.delete()
  await db.open()
})

const data: LinkedData = {
  month: '2026-12',
  income: 75000,
  expense: 12000,
  sleepAvgHours: { 7: 7.254, 30: null },
  fitness: NO_FITNESS,
}

const linked = (p: Partial<Goal>): Goal => ({
  id: p.id ?? 'g',
  createdAt: '2026-10-15T10:00:00.000Z',
  updatedAt: '',
  title: 'x',
  why: '',
  horizon: 'medium',
  dueDate: null,
  area: 'money',
  progressType: 'linked',
  steps: [],
  startValue: null,
  currentValue: null,
  targetValue: 1500,
  unit: '€',
  link: { source: 'money.income.month' },
  parentId: null,
  status: 'active',
  completedAt: null,
  recurrence: 'monthly',
  order: 0,
  ...p,
})

test('fonti: entrate e uscite in €, sonno medio arrotondato, null senza dati', () => {
  expect(linkedValue({ source: 'money.income.month' }, data)).toBe(750)
  expect(linkedValue({ source: 'money.expense.cap.month' }, data)).toBe(120)
  expect(linkedValue({ source: 'sleep.avgHours', days: 7 }, data)).toBe(7.25)
  expect(linkedValue({ source: 'sleep.avgHours', days: 30 }, data)).toBeNull()
  expect(linkedValue(null, data)).toBeNull()
})

test('progresso dei collegati: entrate 750/1500 = 50%, sonno 7,25/8', () => {
  const [income, sleep] = hydrateGoals(
    [
      linked({}),
      linked({ id: 's', link: { source: 'sleep.avgHours', days: 7 }, targetValue: 8, unit: 'h' }),
    ],
    data,
  )
  expect(ownProgress(income)).toBe(0.5)
  expect(progressText(income, 0.5)).toBe('750 / 1.500 €')
  expect(ownProgress(sleep)).toBeCloseTo(7.25 / 8)
})

test('tetto 100 €, spese 120 €: rosso, superato, progresso 0 (rispettato = 100%)', () => {
  const [cap] = hydrateGoals(
    [linked({ link: { source: 'money.expense.cap.month' }, targetValue: 100 })],
    data,
  )
  expect(cap.currentValue).toBe(120)
  expect(capTone(cap)).toBe('over')
  expect(capExceeded(cap)).toBe(true)
  expect(ownProgress(cap)).toBe(0)
  expect(capTone({ currentValue: 80, targetValue: 100 })).toBe('warn')
  expect(capTone({ currentValue: 100, targetValue: 100 })).toBe('over')
  expect(capExceeded({ currentValue: 100, targetValue: 100 })).toBe(false)
  expect(capTone({ currentValue: 79, targetValue: 100 })).toBe('ok')
  // un padre con un tetto rispettato e uno sforato
  const parent = linked({ id: 'p', horizon: 'long', progressType: 'checklist', link: null })
  const ok = { ...cap, id: 'ok', parentId: 'p', currentValue: 50 }
  const over = { ...cap, id: 'over', parentId: 'p' }
  expect(goalProgress(parent, childrenMap([parent, ok, over]))).toBe(0.5)
})

test('mesi da chiudere: dal mese di creazione al mese scorso, saltando quelli registrati', () => {
  expect(monthsToClose('2026-10', '2026-12', new Set())).toEqual(['2026-10', '2026-11'])
  expect(monthsToClose('2026-10', '2026-12', new Set(['2026-10']))).toEqual(['2026-11'])
  expect(monthsToClose('2026-12', '2026-12', new Set())).toEqual([])
  expect(monthsToClose('2025-11', '2026-02', new Set())).toEqual(['2025-11', '2025-12', '2026-01'])
})

test('mese raggiunto: entrate ≥ target, tetto ≤ limite', () => {
  expect(periodAchieved({ source: 'money.income.month' }, 1500, 1500)).toBe(true)
  expect(periodAchieved({ source: 'money.income.month' }, 1499, 1500)).toBe(false)
  expect(periodAchieved({ source: 'money.expense.cap.month' }, 600, 600)).toBe(true)
  expect(periodAchieved({ source: 'money.expense.cap.month' }, 601, 600)).toBe(false)
})

const spend = (day: string, cents: number, type: 'income' | 'expense' = 'expense') =>
  repos.transactions.add({
    type,
    amount: cents,
    day,
    categoryId: 'c',
    description: '',
    descriptionKey: '',
    recurringId: null,
  })

test('dati collegati dal DB e storico dei mesi chiusi (idempotente)', async () => {
  const cap = await saveMoneyGoal('money.expense.cap.month', 100)
  const income = await saveMoneyGoal('money.income.month', 1000)
  expect(cap.recurrence).toBe('monthly')
  expect(cap.area).toBe('money')
  expect(cap.horizon).toBe('medium')
  // finti "creati a ottobre"
  await db.goals.update(cap.id, { createdAt: '2026-10-10T10:00:00.000Z' })
  await db.goals.update(income.id, { createdAt: '2026-11-10T10:00:00.000Z' })
  await spend('2026-10-03', 9000)
  await spend('2026-11-03', 12000)
  await spend('2026-11-04', 120000, 'income')
  await spend('2026-12-02', 12000)

  const d = await loadLinkedData('2026-12-10')
  expect(d.expense).toBe(12000)
  expect(d.income).toBe(0)

  await closeMonthlyPeriods('2026-12-10')
  await closeMonthlyPeriods('2026-12-10')
  const periods = (await db.goalPeriods.toArray()).sort((a, b) =>
    (a.goalId + a.period).localeCompare(b.goalId + b.period),
  )
  const capP = periods.filter((p) => p.goalId === cap.id)
  expect(capP.map((p) => [p.period, p.value, p.achieved])).toEqual([
    ['2026-10', 90, true],
    ['2026-11', 120, false],
  ])
  const incP = periods.filter((p) => p.goalId === income.id)
  expect(incP.map((p) => [p.period, p.value, p.achieved])).toEqual([['2026-11', 1200, true]])
})

test('avviso tetto: una sola volta per mese, di nuovo se torna sotto e risupera', async () => {
  const over = linked({
    id: 'c',
    link: { source: 'money.expense.cap.month' },
    targetValue: 100,
    currentValue: 120,
  })
  const under = { ...over, currentValue: 50 }
  expect((await newlyExceededCaps([over], '2026-12')).map((g) => g.id)).toEqual(['c'])
  expect(await newlyExceededCaps([over], '2026-12')).toEqual([])
  expect(await newlyExceededCaps([under], '2026-12')).toEqual([])
  expect((await newlyExceededCaps([over], '2026-12')).map((g) => g.id)).toEqual(['c'])
  // nuovo mese: nuovo avviso
  expect((await newlyExceededCaps([over], '2027-01')).map((g) => g.id)).toEqual(['c'])
})

describe('fonti Fitness', () => {
  const set = (name: string, kg: number | null, done = true) => ({
    exerciseId: name,
    exerciseName: name,
    setIndex: 0,
    reps: 8,
    weightKg: kg,
    done,
  })
  const session = (day: string, sets: ReturnType<typeof set>[], ended = true) =>
    repos.workoutSessions.add({
      day,
      planId: null,
      dayId: null,
      name: 'A',
      startedAt: `${day}T18:00:00.000Z`,
      endedAt: ended ? `${day}T19:00:00.000Z` : null,
      sets,
      eventId: null,
    })
  const food = (day: string, kcal: number) =>
    repos.foodLogs.add({
      day,
      meal: 'pranzo',
      foodId: null,
      name: 'x',
      quantity: 1,
      unit: 'portion',
      kcal,
      protein: 0,
      carbs: 0,
      fat: 0,
    })

  test('pesate, calorie, allenamenti, carichi e corse letti dal DB', async () => {
    // oggi = giovedì 10/12/2026, settimana dal lunedì 07/12
    await repos.weights.add({ day: '2026-12-09', at: '2026-12-09T07:00:00.000Z', kg: 82.4 })
    await repos.weights.add({ day: '2026-12-10', at: '2026-12-10T07:00:00.000Z', kg: 82.1 })
    await setSetting('nutrition', { age: 32, sex: 'm', heightCm: 180, deficitKcal: 0 })
    await food('2026-12-08', 1500) // entro
    await food('2026-12-09', 9000) // oltre
    await food('2026-12-02', 1500) // fuori dagli ultimi 7 conclusi
    await food('2026-12-10', 1000) // oggi: non conta
    await session('2026-12-08', [set('Panca piana', 80), set('Panca piana', 85, false)])
    await session('2026-12-01', [set('panca  Piana', 82.5), set('Squat', 100)])
    await session('2026-12-09', [set('Squat', 110)], false) // in corso: non conta
    await repos.runs.add({ day: '2026-12-08', km: 5.2, durationSec: null, notes: '' })
    await repos.runs.add({ day: '2026-12-02', km: 10.1, durationSec: null, notes: '' })
    await repos.runs.add({ day: '2026-11-28', km: 12, durationSec: null, notes: '' })

    const f = await loadFitnessData('2026-12-10')
    expect(f.weightKg).toBe(82.1)
    expect(f.caloriesDaysInTarget).toBe(1)
    expect(f.workoutsThisWeek).toBe(1)
    expect(f.exerciseLoads).toEqual({ 'panca piana': 82.5, squat: 100 })
    expect(f.runKmWeek).toBe(5.2)
    expect(f.runKmMonth).toBe(15.3)
    expect(f.longestRunKm).toBe(12)

    const d = { ...data, fitness: f }
    expect(linkedValue({ source: 'fitness.exerciseLoad', exerciseName: 'Panca Piana' }, d)).toBe(
      82.5,
    )
    expect(linkedValue({ source: 'fitness.exerciseLoad', exerciseName: 'Stacco' }, d)).toBeNull()
    expect(linkedValue({ source: 'fitness.runKm', period: 'month' }, d)).toBe(15.3)
    expect(linkedValue({ source: 'fitness.caloriesDaysInTarget', period: 'week' }, d)).toBe(1)
  })

  test('senza profilo calorico la fonte calorie non ha dati', async () => {
    await food('2026-12-08', 1500)
    expect((await loadFitnessData('2026-12-10')).caloriesDaysInTarget).toBeNull()
  })

  test('obiettivo di peso: parte dalla partenza salvata e scende verso il target', async () => {
    const g = await saveGoal({
      title: 'Arrivare a 78 kg',
      why: '',
      horizon: 'medium',
      dueDate: null,
      area: 'fitness',
      progressType: 'linked',
      steps: [],
      startValue: 84,
      currentValue: 99,
      targetValue: 78,
      unit: 'kg',
      parentId: null,
      link: { source: 'fitness.weight' },
    })
    expect(g.startValue).toBe(84)
    expect(g.currentValue).toBeNull()
    expect(g.recurrence).toBeNull()
    const [h] = hydrateGoals([g], { ...data, fitness: { ...NO_FITNESS, weightKg: 82.5 } })
    expect(h.startValue).toBe(84)
    expect(h.currentValue).toBe(82.5)
    expect(ownProgress(h)).toBeCloseTo(0.25)
    expect(progressText(h, ownProgress(h))).toBe('82,5 / 78 kg')
    // le fonti senza partenza contano da 0
    const [r] = hydrateGoals(
      [{ ...g, link: { source: 'fitness.longestRun' }, targetValue: 10, startValue: 5 }],
      { ...data, fitness: { ...NO_FITNESS, longestRunKm: 7.5 } },
    )
    expect(r.startValue).toBe(0)
    expect(ownProgress(r)).toBe(0.75)
  })
})
