import type { DayKey, Goal, GoalArea, GoalHorizon, ID } from '@/db/types'
import { diffDays } from '@/lib/dates'
import type { Token } from '@/theme/tokens'
import { capExceeded, isCap } from './linked'

export const HORIZONS: GoalHorizon[] = ['short', 'medium', 'long']

export const HORIZON_META: Record<
  GoalHorizon,
  { label: string; short: string; priority: string; span: string; token: Token; rank: number }
> = {
  short: {
    label: 'Breve termine',
    short: 'Breve',
    priority: 'Alta',
    span: 'da 1 giorno a ~1 settimana',
    token: 'horizon-short',
    rank: 0,
  },
  medium: {
    label: 'Medio termine',
    short: 'Medio',
    priority: 'Media',
    span: 'da 1 a 6 mesi',
    token: 'horizon-medium',
    rank: 1,
  },
  long: {
    label: 'Lungo termine',
    short: 'Lungo',
    priority: 'Strategica',
    span: 'da 9 mesi a 5–10 anni',
    token: 'horizon-long',
    rank: 2,
  },
}

export const AREAS: GoalArea[] = ['personale', 'fitness', 'money', 'sonno', 'lavoro', 'altro']

export const AREA_META: Record<GoalArea, { label: string; token: Token }> = {
  personale: { label: 'Personale', token: 'personale' },
  fitness: { label: 'Fitness', token: 'fitness' },
  money: { label: 'Money', token: 'money' },
  sonno: { label: 'Sonno', token: 'sonno' },
  lavoro: { label: 'Lavoro', token: 'calendario' },
  altro: { label: 'Altro', token: 'text-muted' },
}

const clamp01 = (n: number) => (Number.isFinite(n) ? Math.min(1, Math.max(0, n)) : 0)

/**
 * Progresso proprio 0..1 (senza figli). Funziona anche per target in discesa (es. peso).
 * I collegati hanno `currentValue` già calcolato dalla fonte (vedi linked.ts).
 * Un tetto di spesa vale 100% finché è rispettato e 0% quando è superato
 * (la barra della card mostra invece quanto del tetto è stato usato).
 */
export function ownProgress(g: Goal): number {
  if (g.status === 'completed') return 1
  if (isCap(g)) return g.targetValue == null ? 0 : capExceeded(g) ? 0 : 1
  if (g.progressType === 'checklist') {
    if (!g.steps.length) return 0
    return g.steps.filter((s) => s.done).length / g.steps.length
  }
  const target = g.targetValue
  const current = g.currentValue
  if (target == null || current == null) return 0
  const start = g.startValue ?? 0
  if (target === start) return current === target ? 1 : 0
  return clamp01((current - start) / (target - start))
}

export type ChildrenMap = Map<ID, Goal[]>

export function childrenMap(goals: Goal[]): ChildrenMap {
  const map: ChildrenMap = new Map()
  for (const g of goals) {
    if (!g.parentId) continue
    const list = map.get(g.parentId) ?? []
    list.push(g)
    map.set(g.parentId, list)
  }
  return map
}

/** Figli che contano nel progresso (gli abbandonati no). */
export const countedChildren = (id: ID, children: ChildrenMap) =>
  (children.get(id) ?? []).filter((c) => c.status !== 'abandoned')

/**
 * Progresso 0..1. Un padre con sotto-obiettivi ha come progresso la media
 * semplice dei figli (decisione 41); i figli completati valgono 100%.
 */
export function goalProgress(g: Goal, children: ChildrenMap, seen: Set<ID> = new Set()): number {
  if (g.status === 'completed') return 1
  if (seen.has(g.id)) return ownProgress(g)
  const kids = countedChildren(g.id, children)
  if (!kids.length) return ownProgress(g)
  const next = new Set(seen).add(g.id)
  return kids.reduce((s, k) => s + goalProgress(k, children, next), 0) / kids.length
}

/** Giorni alla scadenza (negativo = scaduto), null senza scadenza. */
export const daysLeft = (g: Goal, today: DayKey) => (g.dueDate ? diffDays(g.dueDate, today) : null)

export const isOverdue = (g: Goal, today: DayKey) =>
  g.status === 'active' && g.dueDate != null && g.dueDate < today

export function daysLeftLabel(n: number): string {
  if (n < 0) return n === -1 ? 'scaduto ieri' : `scaduto da ${-n} giorni`
  if (n === 0) return 'scade oggi'
  if (n === 1) return 'domani'
  if (n < 60) return `${n} giorni`
  if (n < 730) return `${Math.round(n / 30.44)} mesi`
  return `${Math.round(n / 365.25)} anni`
}

/** Ordinamento: priorità dell'orizzonte, poi scadenza più vicina (senza scadenza in fondo), poi ordine. */
export function compareGoals(a: Goal, b: Goal): number {
  const r = HORIZON_META[a.horizon].rank - HORIZON_META[b.horizon].rank
  if (r) return r
  if (a.dueDate !== b.dueDate) {
    if (!a.dueDate) return 1
    if (!b.dueDate) return -1
    return a.dueDate < b.dueDate ? -1 : 1
  }
  return a.order - b.order || a.createdAt.localeCompare(b.createdAt)
}

export const sortGoals = (goals: Goal[]) => [...goals].sort(compareGoals)

/** Un padre deve avere un orizzonte più lungo del figlio (lungo → medio → breve). */
export const canBeParent = (parent: GoalHorizon, child: GoalHorizon) =>
  HORIZON_META[parent].rank > HORIZON_META[child].rank

/** Orizzonte suggerito per un sotto-obiettivo. */
export const childHorizon = (parent: GoalHorizon): GoalHorizon =>
  parent === 'long' ? 'medium' : 'short'

/** Antenati dal padre diretto alla radice. */
export function ancestors(g: Goal, byId: Map<ID, Goal>): Goal[] {
  const out: Goal[] = []
  const seen = new Set<ID>([g.id])
  let p = g.parentId ? byId.get(g.parentId) : undefined
  while (p && !seen.has(p.id)) {
    out.push(p)
    seen.add(p.id)
    p = p.parentId ? byId.get(p.parentId) : undefined
  }
  return out
}

/** Testo "x/y" per la card (step completati o sotto-obiettivi completati). */
export function progressCount(
  g: Goal,
  children: ChildrenMap,
): { done: number; total: number } | null {
  const kids = countedChildren(g.id, children)
  if (kids.length)
    return { done: kids.filter((k) => k.status === 'completed').length, total: kids.length }
  if (g.progressType === 'checklist' && g.steps.length)
    return { done: g.steps.filter((s) => s.done).length, total: g.steps.length }
  return null
}
