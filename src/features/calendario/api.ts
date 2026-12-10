import { addDays } from 'date-fns'
import { db } from '@/db/db'
import { useLive } from '@/db/hooks'
import { repos } from '@/db/repo'
import type { CalendarCategory, CalendarEvent, DayKey, ID } from '@/db/types'
import { parseDay } from '@/lib/dates'
import { timeToMinutes } from '@/lib/time'

export function useCalendarCategories() {
  return useLive(
    () => db.calendarCategories.orderBy('order').toArray(),
    [],
    [] as CalendarCategory[],
  )
}

/** Eventi che toccano [from, to) (ISO). Le serie ricorrenti si caricano sempre (espanse nel Blocco 15). */
export function useEventsInRange(fromIso: string, toIso: string) {
  return useLive(
    async () => {
      const list = await db.events.where('start').below(toIso).toArray()
      return list.filter((e) => e.rrule || e.end > fromIso)
    },
    [fromIso, toIso],
    [] as CalendarEvent[],
  )
}

export const setCategoryVisible = (c: CalendarCategory, visible: boolean) =>
  repos.calendarCategories.update(c.id, { visible })

export interface EventInput {
  title: string
  allDay: boolean
  /** Giorno di inizio. */
  day: DayKey
  /** Solo "tutto il giorno": ultimo giorno incluso. */
  endDay: DayKey
  startTime: string
  endTime: string
  categoryId: ID | null
  description: string
}

/** Istante locale per giorno + "HH:mm" (data di calendario reale, non il giorno logico). */
export function atTime(day: DayKey, time: string) {
  const d = parseDay(day)
  const m = timeToMinutes(time)
  d.setHours(Math.floor(m / 60), m % 60, 0, 0)
  return d
}

/**
 * Inizio/fine ISO dall'input del form. Con orario: se la fine non è dopo l'inizio, l'evento
 * finisce il giorno dopo (es. 23:00–07:00). Tutto il giorno: fine = mezzanotte dopo l'ultimo giorno.
 */
export function eventTimes(
  input: Pick<EventInput, 'allDay' | 'day' | 'endDay' | 'startTime' | 'endTime'>,
) {
  if (input.allDay) {
    const last = input.endDay < input.day ? input.day : input.endDay
    return {
      start: parseDay(input.day).toISOString(),
      end: addDays(parseDay(last), 1).toISOString(),
    }
  }
  const start = atTime(input.day, input.startTime)
  let end = atTime(input.day, input.endTime)
  if (end <= start) end = addDays(end, 1)
  return { start: start.toISOString(), end: end.toISOString() }
}

export async function saveEvent(input: EventInput, existing?: CalendarEvent) {
  const data = {
    title: input.title.trim() || '(Senza titolo)',
    allDay: input.allDay,
    ...eventTimes(input),
    categoryId: input.categoryId,
    description: input.description.trim(),
  }
  if (existing) {
    await repos.events.update(existing.id, data)
    return { ...existing, ...data }
  }
  return repos.events.add({
    ...data,
    rrule: null,
    exdates: [],
    seriesId: null,
    originalStart: null,
    todoId: null,
    workoutSessionId: null,
  })
}

export const deleteEvent = (e: CalendarEvent) => repos.events.remove(e.id)

export async function restoreEvent(e: CalendarEvent) {
  await db.transaction('rw', db.events, db.tombstones, async () => {
    await db.events.put(e)
    await db.tombstones.delete(e.id)
  })
}
