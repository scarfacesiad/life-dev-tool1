import type { DayKey, SleepEntry } from '@/db/types'
import { addDaysKey, formatTime, parseDay, rangeKeys } from '@/lib/dates'
import { minutesToTime, timeToMinutes } from '@/lib/time'

/**
 * Asse "sera": minuti dalle 18:00 del giorno prima della sveglia.
 * 23:40 → 340, 00:30 → 390, 07:10 → 790. Così letto e sveglia sono confrontabili
 * anche a cavallo della mezzanotte.
 */
export const EVENING_START = 18 * 60
export const toEvening = (clockMin: number) => (((clockMin - EVENING_START) % 1440) + 1440) % 1440
export const fromEvening = (eveningMin: number) => minutesToTime(eveningMin + EVENING_START)

/**
 * Istanti di letto e sveglia per la notte che finisce il giorno `day` (giorno della sveglia).
 * Se l'ora del letto è successiva a quella della sveglia, il letto è il giorno prima.
 */
export function nightTimes(day: DayKey, bed: string, wake: string) {
  const wakeAt = parseDay(day)
  wakeAt.setHours(...hm(wake), 0, 0)
  const bedAt = parseDay(timeToMinutes(bed) >= timeToMinutes(wake) ? addDaysKey(day, -1) : day)
  bedAt.setHours(...hm(bed), 0, 0)
  return { bedtime: bedAt.toISOString(), wakeTime: wakeAt.toISOString() }
}
const hm = (t: string) => t.split(':').map(Number) as [number, number]

/** Minuti dormiti tra due orari "HH:mm" (gestisce la mezzanotte). */
export function durationBetween(bed: string, wake: string) {
  const d = timeToMinutes(wake) - timeToMinutes(bed)
  return d > 0 ? d : d + 1440
}

export const durationMin = (e: Pick<SleepEntry, 'bedtime' | 'wakeTime'>) =>
  Math.round((new Date(e.wakeTime).getTime() - new Date(e.bedtime).getTime()) / 60000)

export const bedClock = (e: SleepEntry) => formatTime(e.bedtime)
export const wakeClock = (e: SleepEntry) => formatTime(e.wakeTime)
/** Letto e sveglia sull'asse "sera" (la sveglia = letto + durata). */
export function eveningRange(e: SleepEntry): [number, number] {
  const start = toEvening(timeToMinutes(bedClock(e)))
  return [start, start + durationMin(e)]
}

const mean = (a: number[]) => a.reduce((s, x) => s + x, 0) / a.length
function stdDev(a: number[]) {
  const m = mean(a)
  return Math.sqrt(mean(a.map((x) => (x - m) ** 2)))
}

export interface SleepTargets {
  targetBedtime: string
  targetWake: string
  targetHours: number
}

/** Serie giornaliera (giorni senza voce = null). */
export function dailySeries(entries: SleepEntry[], from: DayKey, to: DayKey) {
  const byDay = new Map(entries.map((e) => [e.day, e]))
  return rangeKeys(from, to).map((day) => {
    const e = byDay.get(day)
    return {
      day,
      entry: e ?? null,
      minutes: e ? durationMin(e) : null,
      range: e ? eveningRange(e) : null,
    }
  })
}

/** Medie del periodo: ore dormite, orario a letto, orario di sveglia. */
export function averages(entries: SleepEntry[]) {
  if (!entries.length) return null
  const ranges = entries.map(eveningRange)
  return {
    minutes: mean(entries.map(durationMin)),
    bedtime: fromEvening(mean(ranges.map((r) => r[0]))),
    wake: fromEvening(mean(ranges.map((r) => r[1]))),
    count: entries.length,
  }
}

/** Oltre questa deviazione standard media (minuti) la regolarità vale 0. */
export const REGULARITY_ZERO_AT = 90

/**
 * Regolarità 0–100: deviazione standard (minuti) degli orari di letto e sveglia,
 * mediata; 0 min = 100, ≥ 90 min = 0. Servono almeno 2 notti.
 */
export function regularity(entries: SleepEntry[]) {
  if (entries.length < 2) return null
  const ranges = entries.map(eveningRange)
  const sdBed = stdDev(ranges.map((r) => r[0]))
  const sdWake = stdDev(ranges.map((r) => r[1]))
  const sd = (sdBed + sdWake) / 2
  return {
    score: Math.round(100 * Math.max(0, 1 - sd / REGULARITY_ZERO_AT)),
    sdBed: Math.round(sdBed),
    sdWake: Math.round(sdWake),
  }
}

/** Scostamento medio (con segno) dagli orari target: positivo = più tardi del target. */
export function targetDeviation(entries: SleepEntry[], t: SleepTargets) {
  if (!entries.length) return null
  const ranges = entries.map(eveningRange)
  const tBed = toEvening(timeToMinutes(t.targetBedtime))
  let tWake = toEvening(timeToMinutes(t.targetWake))
  if (tWake < tBed) tWake += 1440
  return {
    bed: Math.round(mean(ranges.map((r) => r[0] - tBed))),
    wake: Math.round(mean(ranges.map((r) => r[1] - tWake))),
  }
}

/**
 * Debito di sonno della settimana (lun–dom che inizia a `weekStart`): somma di
 * (obiettivo − dormito) sulle notti registrate. Positivo = debito, negativo = credito.
 */
export function sleepDebt(entries: SleepEntry[], weekStart: DayKey, targetHours: number) {
  const end = addDaysKey(weekStart, 6)
  const week = entries.filter((e) => e.day >= weekStart && e.day <= end)
  const target = targetHours * 60
  return {
    minutes: week.reduce((s, e) => s + (target - durationMin(e)), 0),
    nights: week.length,
  }
}

/** "+25 min" / "−1h 10m" / "in orario". */
export function formatDelta(min: number) {
  if (Math.abs(min) < 1) return 'in orario'
  const a = Math.abs(Math.round(min))
  const h = Math.floor(a / 60)
  const m = a % 60
  const txt = h ? (m ? `${h}h ${m}m` : `${h}h`) : `${m} min`
  return `${min > 0 ? '+' : '−'}${txt}`
}

export const QUALITY_LABELS = ['', 'Pessima', 'Scarsa', 'Discreta', 'Buona', 'Ottima'] as const
