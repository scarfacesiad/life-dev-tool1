import { addDays, format } from 'date-fns'
import { it } from 'date-fns/locale'
import type { DayKey, ID, Weekday } from '@/db/types'
import { formatTime, parseDay, toDayKey, weekdayOf } from '@/lib/dates'
import { minutesToTime } from '@/lib/time'
import type { EventInput, Target } from './api'
import type { Occurrence } from './layout'
import { NO_REPEAT, type Repeat } from './recurrence'

export const longDate = (d: Date | DayKey) =>
  format(typeof d === 'string' ? parseDay(d) : d, 'EEEE d MMMM yyyy', { locale: it })

/** "giovedì 10 dicembre · 09:00 – 10:30" (o "Tutto il giorno"). */
export function eventWhen(o: { start: Date; end: Date; allDay: boolean }) {
  const { start, end } = o
  if (o.allDay) {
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
  /** Occorrenza che si sta modificando (assente per un evento nuovo). */
  target?: Target
  /** Ripetizione della serie all'apertura (per capire se è cambiata). */
  initialRepeat?: Repeat
}

/** Valori del form dall'occorrenza mostrata (per le serie: la data di quella ripetizione). */
export function draftFromOccurrence(o: Occurrence, repeat: Repeat): EventDraft {
  const { event: e, start, end } = o
  return {
    target: { event: e, start },
    initialRepeat: repeat,
    title: e.title,
    allDay: e.allDay,
    day: toDayKey(start),
    endDay: toDayKey(e.allDay ? addDays(end, -1) : end),
    startTime: formatTime(start),
    endTime: formatTime(end),
    categoryId: e.categoryId,
    description: e.description,
    repeat,
  }
}

/** Bozza di un evento nuovo dal giorno e dai minuti (fine esclusa). */
export function newDraft(
  day: DayKey,
  startMin: number,
  endMin: number,
  categoryId: ID | null,
): EventDraft {
  return {
    title: '',
    allDay: false,
    day,
    endDay: day,
    startTime: minutesToTime(startMin),
    endTime: minutesToTime(Math.min(endMin, 1440)),
    categoryId,
    description: '',
    repeat: NO_REPEAT,
  }
}

// ---------- "Ripeti" nel form ----------

export type RepeatOption = 'none' | 'daily' | 'weekly' | 'weekdays' | 'monthly' | 'custom'

const WORKDAYS: Weekday[] = [1, 2, 3, 4, 5]

export function repeatOption(r: Repeat, day: DayKey): RepeatOption {
  if (r.freq === 'NONE') return 'none'
  if (r.freq === 'DAILY') return 'daily'
  if (r.freq === 'MONTHLY') return 'monthly'
  const days = [...r.byDay].sort()
  if (!days.length || (days.length === 1 && days[0] === weekdayOf(day))) return 'weekly'
  if (days.join() === WORKDAYS.join()) return 'weekdays'
  return 'custom'
}

/** Ripetizione dalla scelta del form (giorno della settimana e del mese presi dalla data). */
export function repeatFromOption(
  opt: RepeatOption,
  day: DayKey,
  custom: Weekday[],
  until: string | null,
): Repeat {
  const base = { ...NO_REPEAT, until }
  switch (opt) {
    case 'none':
      return NO_REPEAT
    case 'daily':
      return { ...base, freq: 'DAILY' }
    case 'weekly':
      return { ...base, freq: 'WEEKLY', byDay: [weekdayOf(day)] }
    case 'weekdays':
      return { ...base, freq: 'WEEKLY', byDay: WORKDAYS }
    case 'custom':
      return { ...base, freq: 'WEEKLY', byDay: custom.length ? custom : [weekdayOf(day)] }
    case 'monthly':
      return { ...base, freq: 'MONTHLY', monthDay: parseDay(day).getDate() }
  }
}
