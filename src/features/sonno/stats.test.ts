import type { SleepEntry } from '@/db/types'
import {
  averages,
  dailySeries,
  durationBetween,
  durationMin,
  formatDelta,
  nightTimes,
  regularity,
  sleepDebt,
  targetDeviation,
} from './stats'

const night = (day: string, bed: string, wake: string): SleepEntry => ({
  id: day,
  createdAt: '',
  updatedAt: '',
  day,
  ...nightTimes(day, bed, wake),
  quality: null,
  notes: '',
})

test('durata: 23:40 → 07:10 = 7h 30m sul giorno della sveglia', () => {
  const e = night('2026-12-10', '23:40', '07:10')
  expect(durationMin(e)).toBe(450)
  expect(new Date(e.bedtime).getDate()).toBe(9)
  expect(new Date(e.wakeTime).getDate()).toBe(10)
  expect(durationBetween('23:40', '07:10')).toBe(450)
  // a letto dopo mezzanotte: stesso giorno della sveglia
  const late = night('2026-12-10', '01:15', '08:45')
  expect(durationMin(late)).toBe(450)
  expect(new Date(late.bedtime).getDate()).toBe(10)
  // pomeriggio → sera (turno di notte)
  expect(durationBetween('14:00', '22:00')).toBe(480)
})

test('medie a cavallo della mezzanotte', () => {
  const a = averages([
    night('2026-12-08', '23:30', '07:00'),
    night('2026-12-09', '00:30', '08:00'),
  ])!
  expect(a.bedtime).toBe('00:00')
  expect(a.wake).toBe('07:30')
  expect(a.minutes).toBe(450)
})

test('regolarità 0–100 dalla deviazione standard', () => {
  const same = ['08', '09', '10'].map((d) => night(`2026-12-${d}`, '23:00', '07:00'))
  expect(regularity(same)).toEqual({ score: 100, sdBed: 0, sdWake: 0 })
  // letto ±30 min, sveglia ±30 min → SD 30 → 100·(1 − 30/90) = 67
  const varied = [night('2026-12-08', '22:30', '06:30'), night('2026-12-09', '23:30', '07:30')]
  expect(regularity(varied)).toEqual({ score: 67, sdBed: 30, sdWake: 30 })
  const chaos = [night('2026-12-08', '21:00', '05:00'), night('2026-12-09', '03:00', '11:00')]
  expect(regularity(chaos)?.score).toBe(0)
  expect(regularity([same[0]])).toBeNull()
})

test('scostamento dai target e debito settimanale', () => {
  const t = { targetBedtime: '23:30', targetWake: '07:30', targetHours: 8 }
  const list = [
    night('2026-12-07', '00:00', '07:30'), // 7h30 → debito 30
    night('2026-12-08', '00:30', '08:30'), // 8h → 0
    night('2026-12-09', '23:30', '05:30'), // 6h → 120
    night('2026-12-14', '22:00', '09:00'), // settimana dopo
  ]
  expect(targetDeviation(list.slice(0, 3), t)).toEqual({ bed: 30, wake: -20 })
  expect(sleepDebt(list, '2026-12-07', 8)).toEqual({ minutes: 150, nights: 3 })
  expect(sleepDebt([night('2026-12-08', '22:00', '08:00')], '2026-12-07', 8).minutes).toBe(-120)
  expect(formatDelta(30)).toBe('+30 min')
  expect(formatDelta(-80)).toBe('−1h 20m')
  expect(formatDelta(0)).toBe('in orario')
})

test('serie giornaliera con giorni vuoti', () => {
  const s = dailySeries([night('2026-12-09', '23:40', '07:10')], '2026-12-07', '2026-12-13')
  expect(s).toHaveLength(7)
  expect(s[2]).toMatchObject({ day: '2026-12-09', minutes: 450, range: [340, 790] })
  expect(s[0].minutes).toBeNull()
})
