import { db } from '@/db/db'
import { useLive } from '@/db/hooks'
import { newId, nowIso } from '@/db/ids'
import { repos, type NewRecord } from '@/db/repo'
import type { Goal, GoalStatus, GoalStep, ID } from '@/db/types'

export const useGoals = () => useLive(() => db.goals.toArray(), [], [] as Goal[])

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
>

export const newStep = (title: string): GoalStep => ({
  id: newId(),
  title,
  done: false,
  doneAt: null,
})

export async function saveGoal(input: GoalInput, existing?: Goal): Promise<Goal> {
  const data = {
    ...input,
    title: input.title.trim(),
    why: input.why.trim(),
    unit: input.unit.trim(),
  }
  if (existing) {
    await repos.goals.update(existing.id, data)
    return { ...existing, ...data }
  }
  const record: NewRecord<Goal> = {
    ...data,
    link: null,
    status: 'active',
    completedAt: null,
    recurrence: null,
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
