import { db } from '@/db/db'
import { repos } from '@/db/repo'
import type { Goal } from '@/db/types'
import { closeMonthlyPeriods, loadLinkedData, newlyExceededCaps, saveMoneyGoal } from './api'
import {
  capExceeded,
  capTone,
  hydrateGoals,
  linkedValue,
  monthsToClose,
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
