import { describe, expect, it } from 'vitest'
import type { Run } from '@/db/types'
import {
  bestRunWeekStreak,
  buckets,
  durationFromParts,
  durationToParts,
  formatPace,
  formatRunDuration,
  paceSecPerKm,
  periodOf,
  periodStats,
  rankByDistance,
  rankByPace,
  runWeekStreak,
  shiftPeriod,
  sumKm,
  weekRangeLabel,
} from './stats'

let seq = 0
const run = (day: string, km: number, durationSec: number | null = null): Run => {
  seq++
  const t = `2026-01-01T00:00:${String(seq).padStart(2, '0')}.000Z`
  return { id: `r${seq}`, createdAt: t, updatedAt: t, day, km, durationSec, notes: '' }
}

describe('passo e durata', () => {
  it('calcola il passo medio in s/km', () => {
    expect(paceSecPerKm({ km: 5, durationSec: 25 * 60 })).toBe(300)
    expect(formatPace(paceSecPerKm({ km: 5.3, durationSec: 29 * 60 + 20 }))).toBe('5:32 /km')
    expect(formatPace(332, false)).toBe('5:32')
  })

  it('senza durata il passo non c’è', () => {
    expect(paceSecPerKm({ km: 5, durationSec: null })).toBeNull()
    expect(paceSecPerKm({ km: 0, durationSec: 600 })).toBeNull()
    expect(formatPace(null)).toBe('—')
  })

  it('formatta la durata', () => {
    expect(formatRunDuration(32 * 60 + 5)).toBe('32:05')
    expect(formatRunDuration(3600 + 5 * 60 + 30)).toBe('1:05:30')
  })

  it('legge i campi ore/min/sec', () => {
    expect(durationFromParts('', '', '')).toBeNull()
    expect(durationFromParts('', '32', '15')).toBe(32 * 60 + 15)
    expect(durationFromParts('1', '5', '')).toBe(3900)
    expect(durationFromParts('', '75', '')).toBeNaN()
    expect(durationFromParts('', '3,5', '')).toBeNaN()
    expect(durationToParts(3900)).toEqual(['1', '5', ''])
    expect(durationToParts(null)).toEqual(['', '', ''])
  })
})

describe('classifiche', () => {
  const today = '2026-12-10'
  const runs = [
    run('2025-06-01', 21.1, 2 * 3600),
    run('2026-03-10', 10, 50 * 60),
    run('2026-12-02', 5.3, 27 * 60),
    run('2026-12-05', 10),
    run('2026-12-08', 8, 44 * 60),
  ]

  it('per distanza: corse singole, a parità di km vince la prima', () => {
    expect(rankByDistance(runs, 'all', today).map((r) => r.km)).toEqual([21.1, 10, 10, 8, 5.3])
    expect(rankByDistance(runs, 'all', today)[1].day).toBe('2026-03-10')
    expect(rankByDistance(runs, 'year', today).map((r) => r.km)).toEqual([10, 10, 8, 5.3])
    expect(rankByDistance(runs, 'month', today).map((r) => r.day)).toEqual([
      '2026-12-05',
      '2026-12-08',
      '2026-12-02',
    ])
  })

  it('per passo: solo le corse con durata, dalla più veloce', () => {
    // 5:00, 5:06, 5:30, 5:41
    expect(rankByPace(runs, 'all', today).map((r) => r.day)).toEqual([
      '2026-03-10',
      '2026-12-02',
      '2026-12-08',
      '2025-06-01',
    ])
    expect(rankByPace(runs, 'month', today)).toHaveLength(2)
  })
})

describe('periodi e aggregazioni', () => {
  it('settimana lun–dom, mese e anno', () => {
    expect(periodOf('week', '2026-12-10')).toEqual({
      zoom: 'week',
      from: '2026-12-07',
      to: '2026-12-13',
    })
    expect(periodOf('month', '2026-02-14')).toMatchObject({ from: '2026-02-01', to: '2026-02-28' })
    expect(periodOf('year', '2026-02-14')).toMatchObject({ from: '2026-01-01', to: '2026-12-31' })
    expect(shiftPeriod(periodOf('month', '2026-01-31'), -1)).toMatchObject({
      from: '2025-12-01',
      to: '2025-12-31',
    })
    expect(shiftPeriod(periodOf('week', '2026-12-10'), 1).from).toBe('2026-12-14')
    expect(shiftPeriod(periodOf('year', '2026-12-10'), -1).from).toBe('2025-01-01')
  })

  it('somma più corse nello stesso giorno', () => {
    const runs = [run('2026-12-08', 3.1), run('2026-12-08', 2.2), run('2026-12-10', 5)]
    const b = buckets(runs, periodOf('week', '2026-12-10'), 'day')
    expect(b).toHaveLength(7)
    expect(b[1]).toMatchObject({ key: '2026-12-08', km: 5.3 })
    expect(b[1].runs).toHaveLength(2)
    expect(b[3].km).toBe(5)
    expect(b[0].km).toBe(0)
  })

  it('mese per settimane tagliate ai bordi e anno per mesi', () => {
    const runs = [run('2026-12-01', 4), run('2026-12-06', 6), run('2026-12-31', 10)]
    const weeks = buckets(runs, periodOf('month', '2026-12-10'), 'week')
    expect(weeks.map((w) => [w.from, w.to])).toEqual([
      ['2026-12-01', '2026-12-06'],
      ['2026-12-07', '2026-12-13'],
      ['2026-12-14', '2026-12-20'],
      ['2026-12-21', '2026-12-27'],
      ['2026-12-28', '2026-12-31'],
    ])
    expect(weeks[0].km).toBe(10)
    expect(weeks[4].km).toBe(10)
    expect(weekRangeLabel('2026-12-01', '2026-12-06')).toBe('1–6 dic')

    const months = buckets(runs, periodOf('year', '2026-12-10'), 'month')
    expect(months).toHaveLength(12)
    expect(months[11]).toMatchObject({ key: '2026-12', km: 20 })
    expect(months[0].km).toBe(0)
  })

  it('statistiche del periodo e confronto col precedente', () => {
    const runs = [
      run('2026-12-01', 5, 30 * 60),
      run('2026-12-03', 10),
      run('2026-12-09', 6, 30 * 60),
      run('2026-11-20', 10),
    ]
    const s = periodStats(runs, periodOf('month', '2026-12-10'))
    expect(s.km).toBe(21)
    expect(s.count).toBe(3)
    expect(s.avgKm).toBe(7)
    expect(s.longest?.km).toBe(10)
    expect(s.previousKm).toBe(10)
    expect(s.change).toBeCloseTo(110)
    // passo medio sulle sole corse con durata: 60 min / 11 km
    expect(s.avgPace).toBeCloseTo(3600 / 11)

    const empty = periodStats(runs, periodOf('month', '2026-10-10'))
    expect(empty).toMatchObject({ km: 0, count: 0, avgKm: null, longest: null, avgPace: null })
    expect(empty.change).toBeNull()
  })

  it('somma i km senza errori di virgola mobile', () => {
    expect(sumKm([run('2026-12-01', 0.1), run('2026-12-01', 0.2)])).toBe(0.3)
  })
})

describe('settimane di fila', () => {
  it('conta questa settimana solo se c’è già una corsa', () => {
    const runs = [run('2026-11-24', 5), run('2026-12-01', 5), run('2026-12-03', 5)]
    // oggi giovedì 10/12: settimana corrente vuota → conta da quella prima
    expect(runWeekStreak(runs, '2026-12-10')).toBe(2)
    expect(runWeekStreak([...runs, run('2026-12-07', 3)], '2026-12-10')).toBe(3)
    // un buco interrompe la serie
    expect(runWeekStreak([run('2026-11-17', 5), run('2026-12-08', 5)], '2026-12-10')).toBe(1)
    expect(runWeekStreak([], '2026-12-10')).toBe(0)
  })

  it('record delle settimane di fila', () => {
    const runs = [
      run('2026-10-05', 5),
      run('2026-10-12', 5),
      run('2026-10-19', 5),
      run('2026-11-30', 5),
    ]
    expect(bestRunWeekStreak(runs)).toBe(3)
    expect(bestRunWeekStreak([])).toBe(0)
  })
})
