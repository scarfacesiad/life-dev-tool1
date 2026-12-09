import {
  addDays as dfAddDays,
  addMonths,
  differenceInCalendarDays,
  endOfMonth,
  format,
  getISODay,
  parse,
  startOfISOWeek,
  startOfMonth,
  subHours,
} from 'date-fns'
import { it } from 'date-fns/locale'
import type { DayKey, MonthKey, Weekday } from '@/db/types'

/**
 * Ora in cui finisce la "giornata logica" (default 04:00): un evento all'01:30
 * appartiene al giorno precedente. Impostata all'avvio dalle Impostazioni.
 */
let dayEndHour = 4

export function setDayEndHour(hour: number) {
  dayEndHour = Math.min(12, Math.max(0, Math.round(hour)))
}
export const getDayEndHour = () => dayEndHour

export const DAY_FORMAT = 'yyyy-MM-dd'
export const MONTH_FORMAT = 'yyyy-MM'

export const toDayKey = (d: Date): DayKey => format(d, DAY_FORMAT)
export const toMonthKey = (d: Date): MonthKey => format(d, MONTH_FORMAT)

/** Giorno logico di un istante (tiene conto della fine giornata alle 04:00). */
export function logicalDay(at: Date | string = new Date()): DayKey {
  const d = typeof at === 'string' ? new Date(at) : at
  return toDayKey(subHours(d, dayEndHour))
}

export const todayKey = () => logicalDay(new Date())

/** Data locale a mezzanotte del giorno indicato. */
export const parseDay = (key: DayKey) => parse(key, DAY_FORMAT, new Date())
export const parseMonth = (key: MonthKey) => parse(key, MONTH_FORMAT, new Date())

export const addDaysKey = (key: DayKey, n: number) => toDayKey(dfAddDays(parseDay(key), n))
export const diffDays = (a: DayKey, b: DayKey) => differenceInCalendarDays(parseDay(a), parseDay(b))

/** Lunedì della settimana del giorno. */
export const weekStartKey = (key: DayKey) => toDayKey(startOfISOWeek(parseDay(key)))
export const weekDaysKeys = (key: DayKey) => {
  const start = weekStartKey(key)
  return Array.from({ length: 7 }, (_, i) => addDaysKey(start, i))
}

export const monthOfDay = (key: DayKey): MonthKey => key.slice(0, 7)
export const addMonthsKey = (key: MonthKey, n: number) => toMonthKey(addMonths(parseMonth(key), n))
export const monthDaysKeys = (key: MonthKey) => {
  const start = startOfMonth(parseMonth(key))
  const n = endOfMonth(start).getDate()
  return Array.from({ length: n }, (_, i) => toDayKey(dfAddDays(start, i)))
}

/** Intervallo di giorni [from, to] inclusi. */
export function rangeKeys(from: DayKey, to: DayKey): DayKey[] {
  const n = diffDays(to, from)
  return Array.from({ length: Math.max(0, n + 1) }, (_, i) => addDaysKey(from, i))
}

export const weekdayOf = (key: DayKey) => getISODay(parseDay(key)) as Weekday

// ----- Formattazione italiana -----

/** 09/12/2026 */
export const formatDate = (key: DayKey) => format(parseDay(key), 'dd/MM/yyyy')
/** 9 dic */
export const formatDayShort = (key: DayKey) => format(parseDay(key), 'd MMM', { locale: it })
/** mercoledì 9 dicembre */
export const formatDayLong = (key: DayKey) => format(parseDay(key), 'EEEE d MMMM', { locale: it })
/** dicembre 2026 */
export const formatMonth = (key: MonthKey) => format(parseMonth(key), 'MMMM yyyy', { locale: it })
/** 23:40 */
export const formatTime = (d: Date | string) => format(typeof d === 'string' ? new Date(d) : d, 'HH:mm')

export const WEEKDAY_SHORT: Record<Weekday, string> = {
  1: 'lun',
  2: 'mar',
  3: 'mer',
  4: 'gio',
  5: 'ven',
  6: 'sab',
  7: 'dom',
}
export const WEEKDAY_LETTER: Record<Weekday, string> = { 1: 'L', 2: 'M', 3: 'M', 4: 'G', 5: 'V', 6: 'S', 7: 'D' }

/** "Oggi", "Domani", "Ieri" oppure data breve. */
export function relativeDayLabel(key: DayKey, today: DayKey = todayKey()) {
  const d = diffDays(key, today)
  if (d === 0) return 'Oggi'
  if (d === 1) return 'Domani'
  if (d === -1) return 'Ieri'
  return formatDayLong(key)
}

/** Minuti → "1h 25m" / "45m". */
export function formatMinutes(min: number) {
  const m = Math.round(min)
  const h = Math.floor(m / 60)
  const r = m % 60
  if (h === 0) return `${r}m`
  return r === 0 ? `${h}h` : `${h}h ${r}m`
}

/**
 * Istante reale per un orario "HH:mm" in un giorno logico:
 * gli orari prima della fine giornata (es. 01:30) cadono nella data successiva.
 */
export function dayTimeToDate(day: DayKey, time: string): Date {
  const [h, m] = time.split(':').map(Number)
  const d = parseDay(day)
  d.setHours(h, m, 0, 0)
  if (h < dayEndHour) d.setDate(d.getDate() + 1)
  return d
}
