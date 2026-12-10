import { db } from '@/db/db'
import { useLive } from '@/db/hooks'
import { repos } from '@/db/repo'
import type { DayKey, SleepEntry } from '@/db/types'
import { nightTimes } from './stats'

/** Notti con sveglia tra `from` e `to` inclusi, in ordine di giorno. */
export function useSleepEntries(from: DayKey, to: DayKey) {
  return useLive(
    () => db.sleepEntries.where('day').between(from, to, true, true).sortBy('day'),
    [from, to],
    [] as SleepEntry[],
  )
}

export interface NightInput {
  day: DayKey
  bed: string
  wake: string
  quality: SleepEntry['quality']
  notes: string
}

export class NightExistsError extends Error {}

/** Salva la notte (una sola per giorno della sveglia). */
export async function saveNight(input: NightInput, existing?: SleepEntry) {
  const other = await db.sleepEntries.where('day').equals(input.day).first()
  if (other && other.id !== existing?.id) throw new NightExistsError(input.day)
  const data = {
    day: input.day,
    ...nightTimes(input.day, input.bed, input.wake),
    quality: input.quality,
    notes: input.notes.trim(),
  }
  if (existing) return repos.sleepEntries.update(existing.id, data)
  return repos.sleepEntries.add(data)
}

export const getNight = (day: DayKey) => db.sleepEntries.where('day').equals(day).first()
export const deleteNight = (e: SleepEntry) => repos.sleepEntries.remove(e.id)

export async function restoreNight(e: SleepEntry) {
  await db.transaction('rw', db.sleepEntries, db.tombstones, async () => {
    await db.sleepEntries.put(e)
    await db.tombstones.delete(e.id)
  })
}
