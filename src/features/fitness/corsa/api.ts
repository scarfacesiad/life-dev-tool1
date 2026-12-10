import { db } from '@/db/db'
import { useLiveMaybe } from '@/db/hooks'
import { repos } from '@/db/repo'
import type { DayKey, Run } from '@/db/types'
import { byDate } from './stats'

/** Tutte le corse, dalla più vecchia; undefined mentre carica. */
export function useRuns() {
  return useLiveMaybe(async () => (await db.runs.toArray()).sort(byDate), [])
}

export interface RunInput {
  day: DayKey
  km: number
  durationSec: number | null
  notes: string
}

export async function saveRun(input: RunInput, existing?: Run) {
  const data = { ...input, notes: input.notes.trim() }
  if (existing) {
    await repos.runs.update(existing.id, data)
    return { ...existing, ...data }
  }
  return repos.runs.add(data)
}

export const deleteRun = (r: Run) => repos.runs.remove(r.id)

export async function restoreRun(r: Run) {
  await db.transaction('rw', db.runs, db.tombstones, async () => {
    await db.runs.put(r)
    await db.tombstones.delete(r.id)
  })
}
