import { db } from '@/db/db'
import { useLive, useLiveMaybe } from '@/db/hooks'
import { nowIso } from '@/db/ids'
import { repos } from '@/db/repo'
import type { Checkin, CheckinAnswer, CheckinQuestion, DayKey, ID } from '@/db/types'
import { isComplete, isDone } from './logic'

/** Domande attive, in ordine. */
export function useCheckinQuestions() {
  return useLive(
    async () => (await db.checkinQuestions.orderBy('order').toArray()).filter((q) => q.active),
    [],
    [] as CheckinQuestion[],
  )
}

export function useCheckin(day: DayKey | null) {
  return useLiveMaybe(
    async () => (day ? ((await db.checkins.where('day').equals(day).first()) ?? null) : null),
    [day],
  )
}

/** Check-in tra `from` e `to` inclusi, in ordine di giorno. */
export function useCheckins(from: DayKey, to: DayKey) {
  return useLive(
    () => db.checkins.where('day').between(from, to, true, true).sortBy('day'),
    [from, to],
    [] as Checkin[],
  )
}

/** Insieme dei giorni con check-in completato (undefined mentre carica). */
export function useDoneDaysMaybe() {
  return useLiveMaybe(async () => {
    const all = await db.checkins.toArray()
    return new Set(all.filter(isDone).map((c) => c.day))
  }, [])
}

export function useDoneDays() {
  return useDoneDaysMaybe() ?? new Set<DayKey>()
}

/**
 * Salva le risposte del giorno (un solo record per giorno).
 * `completedAt` si imposta quando le obbligatorie ci sono (e resta quello della prima volta).
 */
export async function saveCheckin(
  day: DayKey,
  answers: Record<ID, CheckinAnswer>,
  questions: CheckinQuestion[],
): Promise<Checkin> {
  const clean: Record<ID, CheckinAnswer> = {}
  for (const [id, a] of Object.entries(answers)) {
    const extra = a.extraText?.trim()
    const value = typeof a.value === 'string' ? a.value.trim() || null : a.value
    if (value == null && !extra) continue
    clean[id] = extra ? { value, extraText: extra } : { value }
  }
  const complete = isComplete(clean, questions)
  return db.transaction('rw', db.checkins, async () => {
    const existing = await db.checkins.where('day').equals(day).first()
    const completedAt = complete ? (existing?.completedAt ?? nowIso()) : null
    if (existing) {
      await repos.checkins.update(existing.id, { answers: clean, completedAt })
      return { ...existing, answers: clean, completedAt }
    }
    return repos.checkins.add({ day, answers: clean, completedAt })
  })
}
