import type { Goal } from '@/db/types'
import {
  ancestors,
  canBeParent,
  childrenMap,
  daysLeft,
  daysLeftLabel,
  goalProgress,
  isOverdue,
  ownProgress,
  progressCount,
  sortGoals,
} from './stats'

let n = 0
const goal = (p: Partial<Goal> = {}): Goal => ({
  id: p.id ?? `g${++n}`,
  createdAt: `2026-01-01T00:00:0${n % 10}Z`,
  updatedAt: '',
  title: 'x',
  why: '',
  horizon: 'short',
  dueDate: null,
  area: 'altro',
  progressType: 'checklist',
  steps: [],
  startValue: null,
  currentValue: null,
  targetValue: null,
  unit: '',
  link: null,
  parentId: null,
  status: 'active',
  completedAt: null,
  recurrence: null,
  order: 0,
  ...p,
})
const step = (done: boolean) => ({ id: String(Math.random()), title: 's', done, doneAt: null })

test('progresso checklist e numerico (anche in discesa)', () => {
  expect(ownProgress(goal({ steps: [step(true), step(false), step(false), step(true)] }))).toBe(0.5)
  expect(ownProgress(goal())).toBe(0)
  const num = goal({ progressType: 'numeric', startValue: 0, currentValue: 750, targetValue: 1500 })
  expect(ownProgress(num)).toBe(0.5)
  const weight = goal({
    progressType: 'numeric',
    startValue: 90,
    currentValue: 85,
    targetValue: 80,
  })
  expect(ownProgress(weight)).toBe(0.5)
  expect(ownProgress({ ...weight, currentValue: 95 })).toBe(0)
  expect(ownProgress({ ...weight, currentValue: 78 })).toBe(1)
  expect(ownProgress(goal({ status: 'completed' }))).toBe(1)
})

test('padre = media semplice dei figli, abbandonati esclusi', () => {
  const parent = goal({ id: 'p', horizon: 'long', steps: [step(false)] })
  const a = goal({ parentId: 'p', horizon: 'medium', steps: [step(true), step(true)] })
  const b = goal({ parentId: 'p', horizon: 'medium', steps: [step(false), step(false)] })
  const c = goal({ parentId: 'p', status: 'abandoned', steps: [step(true)] })
  const map = childrenMap([parent, a, b, c])
  expect(goalProgress(parent, map)).toBe(0.5)
  expect(progressCount(parent, map)).toEqual({ done: 0, total: 2 })
  // spunto uno step di b → il padre sale
  const b2 = { ...b, steps: [step(true), step(false)] }
  expect(goalProgress(parent, childrenMap([parent, a, b2, c]))).toBe(0.75)
  // nipoti: il medio aggrega i suoi brevi
  const s = goal({ parentId: b.id, steps: [step(true)] })
  expect(goalProgress(parent, childrenMap([parent, a, b, s]))).toBe(1)
})

test('ordinamento: orizzonte, poi scadenza, senza scadenza in fondo', () => {
  const l = goal({ id: 'l', horizon: 'long', dueDate: '2026-01-01' })
  const s1 = goal({ id: 's1', dueDate: '2026-12-20' })
  const s2 = goal({ id: 's2', dueDate: '2026-12-10' })
  const s3 = goal({ id: 's3' })
  const m = goal({ id: 'm', horizon: 'medium', dueDate: '2027-01-01' })
  expect(sortGoals([l, s3, m, s1, s2]).map((g) => g.id)).toEqual(['s2', 's1', 's3', 'm', 'l'])
})

test('giorni rimanenti e ritardo', () => {
  const g = goal({ dueDate: '2026-12-14' })
  expect(daysLeft(g, '2026-12-09')).toBe(5)
  expect(isOverdue(g, '2026-12-15')).toBe(true)
  expect(isOverdue(g, '2026-12-14')).toBe(false)
  expect(isOverdue({ ...g, status: 'completed' }, '2026-12-20')).toBe(false)
  expect(daysLeftLabel(0)).toBe('scade oggi')
  expect(daysLeftLabel(-3)).toBe('scaduto da 3 giorni')
  expect(daysLeftLabel(120)).toBe('4 mesi')
})

test('gerarchia: padre solo con orizzonte più lungo, antenati', () => {
  expect(canBeParent('long', 'medium')).toBe(true)
  expect(canBeParent('long', 'short')).toBe(true)
  expect(canBeParent('medium', 'medium')).toBe(false)
  expect(canBeParent('short', 'long')).toBe(false)
  const root = goal({ id: 'r', horizon: 'long' })
  const mid = goal({ id: 'mm', horizon: 'medium', parentId: 'r' })
  const leaf = goal({ id: 'lf', parentId: 'mm' })
  const byId = new Map([root, mid, leaf].map((g) => [g.id, g]))
  expect(ancestors(leaf, byId).map((g) => g.id)).toEqual(['mm', 'r'])
})
