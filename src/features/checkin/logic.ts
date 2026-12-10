import type { Checkin, CheckinAnswer, CheckinAnswerType, CheckinQuestion, DayKey } from '@/db/types'
import { addDaysKey, dayTimeToDate } from '@/lib/dates'

/** Ora (del giorno dopo) fino a cui si può ancora fare il check-in in ritardo. */
export const LATE_DEADLINE = '12:00'

export const SCALE5_EMOJI = ['😞', '🙁', '😐', '🙂', '😄'] as const
export const SCALE5_LABELS = ['Male', 'Così così', 'Normale', 'Bene', 'Benissimo'] as const

export const YES_PARTIAL_NO = [
  { value: 2, label: 'Sì', emoji: '✅' },
  { value: 1, label: 'In parte', emoji: '🟡' },
  { value: 0, label: 'No', emoji: '❌' },
] as const

export const YES_NO = [
  { value: 1, label: 'Sì', emoji: '👍' },
  { value: 0, label: 'No', emoji: '👎' },
] as const

export const ANSWER_TYPE_LABELS: Record<CheckinAnswerType, string> = {
  scale5: 'Scala 1–5',
  slider10: 'Slider 1–10',
  yesno: 'Sì / No',
  yesPartialNo: 'Sì / In parte / No',
  text: 'Testo',
}

/** Una risposta "c'è": numero scelto o testo non vuoto. */
export function hasValue(a: CheckinAnswer | undefined): boolean {
  if (!a || a.value == null) return false
  return typeof a.value === 'string' ? a.value.trim() !== '' : true
}

/** Il check-in conta come fatto se tutte le domande obbligatorie attive hanno una risposta. */
export function isComplete(
  answers: Record<string, CheckinAnswer>,
  questions: Pick<CheckinQuestion, 'id' | 'required' | 'active'>[],
) {
  return questions.filter((q) => q.active && q.required).every((q) => hasValue(answers[q.id]))
}

export const isDone = (c: Pick<Checkin, 'completedAt'> | undefined) => !!c?.completedAt

/** Istante (reale) dopo il quale il check-in del giorno non si può più fare: le 12:00 del giorno dopo. */
export const lateDeadline = (day: DayKey) => dayTimeToDate(addDaysKey(day, 1), LATE_DEADLINE)

/** Si può ancora fare (o modificare) il check-in di quel giorno? */
export function canCheckin(day: DayKey, today: DayKey, now: Date = new Date()) {
  if (day > today) return false
  return day === today || now < lateDeadline(day)
}

/** Ieri è ancora recuperabile e non è stato fatto? */
export function lateDayPending(today: DayKey, done: Set<DayKey>, now: Date = new Date()) {
  const y = addDaysKey(today, -1)
  return !done.has(y) && canCheckin(y, today, now) ? y : null
}

/**
 * Giorno per cui mostrare il promemoria in app (modal/banner), o null:
 * - oggi, se è passato l'orario del check-in e non è fatto;
 * - altrimenti ieri, se è ancora entro le 12:00 e non è fatto.
 */
export function reminderDay(
  today: DayKey,
  time: string,
  done: Set<DayKey>,
  now: Date = new Date(),
) {
  if (!done.has(today) && now >= dayTimeToDate(today, time)) return today
  return lateDayPending(today, done, now)
}

/**
 * Giorni consecutivi con check-in fatto, fino a oggi.
 * Se oggi non è ancora fatto la serie non è rotta: si conta da ieri.
 */
export function checkinStreak(done: Set<DayKey>, today: DayKey) {
  let d = done.has(today) ? today : addDaysKey(today, -1)
  let n = 0
  while (done.has(d)) {
    n++
    d = addDaysKey(d, -1)
  }
  return n
}

/** Serie più lunga di sempre. */
export function bestCheckinStreak(done: Set<DayKey>) {
  const days = [...done].sort()
  let best = 0
  let cur = 0
  let prev: DayKey | null = null
  for (const d of days) {
    cur = prev && addDaysKey(prev, 1) === d ? cur + 1 : 1
    best = Math.max(best, cur)
    prev = d
  }
  return best
}

/** Testo leggibile di una risposta (riepilogo). */
export function formatAnswer(type: CheckinAnswerType, a: CheckinAnswer | undefined): string {
  if (!hasValue(a)) return '—'
  const v = a!.value
  switch (type) {
    case 'scale5':
      return `${SCALE5_EMOJI[Number(v) - 1] ?? ''} ${v}/5`
    case 'slider10':
      return `${v}/10`
    case 'yesno':
      return YES_NO.find((o) => o.value === v)?.label ?? String(v)
    case 'yesPartialNo':
      return YES_PARTIAL_NO.find((o) => o.value === v)?.label ?? String(v)
    case 'text':
      return String(v)
  }
}
