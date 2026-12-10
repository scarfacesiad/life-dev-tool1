import { addDays, format } from 'date-fns'
import { it } from 'date-fns/locale'
import type { CalendarEvent, DayKey } from '@/db/types'
import { formatTime, parseDay, toDayKey } from '@/lib/dates'
import type { EventInput } from './api'

export const longDate = (d: Date | DayKey) =>
  format(typeof d === 'string' ? parseDay(d) : d, 'EEEE d MMMM yyyy', { locale: it })

/** "giovedì 10 dicembre · 09:00 – 10:30" (o "Tutto il giorno"). */
export function eventWhen(e: CalendarEvent) {
  const start = new Date(e.start)
  const end = new Date(e.end)
  if (e.allDay) {
    const last = addDays(end, -1)
    return toDayKey(last) === toDayKey(start)
      ? `${longDate(start)} · Tutto il giorno`
      : `${format(start, 'd MMM', { locale: it })} – ${format(last, 'd MMM yyyy', { locale: it })} · Tutto il giorno`
  }
  if (
    toDayKey(start) === toDayKey(end) ||
    (end.getHours() === 0 && end.getMinutes() === 0 && +end - +start <= 864e5)
  )
    return `${longDate(start)} · ${formatTime(start)} – ${formatTime(end)}`
  return `${format(start, 'd MMM HH:mm', { locale: it })} – ${format(end, 'd MMM HH:mm', { locale: it })}`
}

export interface EventDraft extends EventInput {
  existing?: CalendarEvent
}

/** Valori del form da un evento esistente. */
export function draftFromEvent(e: CalendarEvent): EventDraft {
  const start = new Date(e.start)
  const end = new Date(e.end)
  return {
    existing: e,
    title: e.title,
    allDay: e.allDay,
    day: toDayKey(start),
    endDay: toDayKey(e.allDay ? addDays(end, -1) : end),
    startTime: formatTime(start),
    endTime: formatTime(end),
    categoryId: e.categoryId,
    description: e.description,
  }
}
