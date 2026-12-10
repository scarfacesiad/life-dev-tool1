import { format } from 'date-fns'
import { db } from '@/db/db'
import { useLiveMaybe } from '@/db/hooks'
import { repos } from '@/db/repo'
import type { DayKey, WeightEntry } from '@/db/types'
import { dayTimeToDate } from '@/lib/dates'

/** Tutte le pesate, dalla più vecchia; undefined mentre carica. */
export function useWeights() {
  return useLiveMaybe(() => db.weights.orderBy('at').toArray(), [])
}

export interface WeightInput {
  day: DayKey
  kg: number
  /** "HH:mm"; vuoto = adesso (oggi) o l'ora attuale nel giorno scelto. */
  time?: string
}

/** Istante della pesata: il giorno scelto all'ora indicata (o all'ora attuale). */
export function weightAt(day: DayKey, time?: string, now = new Date()) {
  return dayTimeToDate(day, time || format(now, 'HH:mm')).toISOString()
}

export async function saveWeight(input: WeightInput, existing?: WeightEntry) {
  const kg = Math.round(input.kg * 100) / 100
  if (existing) {
    const sameDay = existing.day === input.day
    const at = sameDay && !input.time ? existing.at : weightAt(input.day, input.time)
    const data = { day: input.day, kg, at }
    await repos.weights.update(existing.id, data)
    return { ...existing, ...data }
  }
  return repos.weights.add({ day: input.day, kg, at: weightAt(input.day, input.time) })
}

export const deleteWeight = (e: WeightEntry) => repos.weights.remove(e.id)

export async function restoreWeight(e: WeightEntry) {
  await db.transaction('rw', db.weights, db.tombstones, async () => {
    await db.weights.put(e)
    await db.tombstones.delete(e.id)
  })
}
