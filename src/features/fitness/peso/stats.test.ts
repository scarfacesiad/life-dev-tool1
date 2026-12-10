import { describe, expect, it } from 'vitest'
import type { WeightEntry } from '@/db/types'
import {
  axisTicks,
  dailyWeights,
  dayNum,
  estimateArrival,
  formatKgDiff,
  groupWeights,
  movingAverage,
  numDay,
  pointsInWindow,
  segmentStops,
  shiftEnd,
  stepZoom,
  supersededIds,
  weightTrend,
  windowOf,
  windowStats,
} from './stats'

let seq = 0
const w = (day: string, kg: number, time = '08:00'): WeightEntry => {
  seq++
  return {
    id: `w${seq}`,
    createdAt: '',
    updatedAt: '',
    day,
    at: `${day}T${time}:00.000Z`,
    kg,
  }
}

describe('pesate per giorno', () => {
  it("vale l'ultima del giorno e le altre risultano superate", () => {
    const a = w('2026-12-01', 80.4, '07:00')
    const b = w('2026-12-01', 80.0, '21:00')
    const c = w('2026-11-30', 81)
    const daily = dailyWeights([a, c, b])
    expect(daily.map((d) => [d.day, d.kg])).toEqual([
      ['2026-11-30', 81],
      ['2026-12-01', 80],
    ])
    expect([...supersededIds([a, b, c])]).toEqual([a.id])
  })

  it('media mobile a 7 giorni sui soli giorni pesati', () => {
    const daily = dailyWeights([
      w('2026-12-01', 80),
      w('2026-12-03', 82),
      w('2026-12-07', 81),
      w('2026-12-08', 79),
    ])
    expect(movingAverage(daily).map((d) => d.kg)).toEqual([80, 81, 81, 80.67])
  })

  it('differenza formattata con segno', () => {
    expect(formatKgDiff(-0.4)).toBe('−0,4 kg')
    expect(formatKgDiff(0.25)).toBe('+0,3 kg')
    expect(formatKgDiff(0.01)).toBe('±0 kg')
  })
})

describe('finestra e zoom', () => {
  const daily = dailyWeights([w('2026-03-02', 90), w('2026-12-09', 82)])

  it('giorni, settimane lun–dom, mesi interi', () => {
    expect(windowOf('day', 30, '2026-12-10', daily, '2026-12-10')).toMatchObject({
      from: '2026-11-11',
      to: '2026-12-10',
      grouping: 'day',
    })
    expect(windowOf('week', 13, '2026-12-10', daily, '2026-12-10')).toMatchObject({
      from: '2026-09-14',
      to: '2026-12-13',
      grouping: 'week',
    })
    expect(windowOf('month', 12, '2026-12-10', daily, '2026-12-10')).toMatchObject({
      from: '2026-01-01',
      to: '2026-12-31',
      grouping: 'month',
    })
  })

  it('"Tutto" parte dalla prima pesata e sceglie l\'aggregazione', () => {
    const all = windowOf('all', 0, '2026-12-10', daily, '2026-12-10')
    expect(all).toMatchObject({ from: '2026-03-02', to: '2026-12-10', grouping: 'week' })
    const short = windowOf('all', 0, '2026-12-10', daily.slice(1), '2026-12-10')
    expect(short).toMatchObject({ from: '2026-12-09', grouping: 'day' })
  })

  it('le frecce spostano di una finestra intera', () => {
    const day = windowOf('day', 30, '2026-12-10', daily, '2026-12-10')
    expect(shiftEnd(day, -1)).toBe('2026-11-10')
    const month = windowOf('month', 12, '2026-12-10', daily, '2026-12-10')
    expect(shiftEnd(month, -1)).toBe('2025-12-31')
  })

  it('la rotella scorre la scala dello zoom e si ferma agli estremi', () => {
    expect(stepZoom({ zoom: 'day', span: 30 }, 1)).toEqual({ zoom: 'day', span: 60 })
    expect(stepZoom({ zoom: 'day', span: 90 }, 1)).toEqual({ zoom: 'week', span: 13 })
    expect(stepZoom({ zoom: 'day', span: 7 }, -1)).toEqual({ zoom: 'day', span: 7 })
    expect(stepZoom({ zoom: 'month', span: 36 }, 1)).toEqual({ zoom: 'all', span: 0 })
    expect(stepZoom({ zoom: 'all', span: 0 }, 1)).toEqual({ zoom: 'all', span: 0 })
  })

  it("tick dell'asse dentro la finestra", () => {
    const win = windowOf('day', 7, '2026-12-10', daily, '2026-12-10')
    const ticks = axisTicks(win)
    expect(ticks[0]).toBe(dayNum('2026-12-04'))
    expect(ticks.every((t) => t >= dayNum('2026-12-04') && t <= dayNum('2026-12-10'))).toBe(true)
    expect(numDay(dayNum('2026-03-29'))).toBe('2026-03-29')
  })
})

describe('punti del grafico', () => {
  const daily = dailyWeights([
    w('2026-11-30', 82), // lun
    w('2026-12-02', 81),
    w('2026-12-07', 80.5), // lun dopo
    w('2026-12-09', 80.1),
  ])

  it('in Settimane ogni punto è la media, con la differenza dal precedente', () => {
    const pts = groupWeights(daily, 'week')
    expect(pts.map((p) => [p.key, p.kg, p.count, p.diff])).toEqual([
      ['2026-11-30', 81.5, 2, null],
      ['2026-12-07', 80.3, 2, -1.2],
    ])
    expect(pts[0].x).toBe(dayNum('2026-11-30') + 3)
  })

  it('in Giorni la differenza è dalla pesata precedente, anche fuori finestra', () => {
    const pts = groupWeights(daily, 'day')
    const { visible, withEdges } = pointsInWindow(pts, { from: '2026-12-05', to: '2026-12-31' })
    expect(visible.map((p) => p.key)).toEqual(['2026-12-07', '2026-12-09'])
    expect(visible[0].diff).toBe(-0.5)
    expect(withEdges.map((p) => p.key)).toEqual(['2026-12-02', '2026-12-07', '2026-12-09'])
  })

  it('gradiente: verde dove scende, rosso dove sale; niente gradiente se piatta', () => {
    const stops = segmentStops([
      { x: 0, kg: 82 },
      { x: 2, kg: 81 },
      { x: 4, kg: 81.5 },
    ])
    expect(stops).toEqual([
      { offset: 0, dir: 'down' },
      { offset: 0.5, dir: 'down' },
      { offset: 0.5, dir: 'up' },
      { offset: 1, dir: 'up' },
    ])
    expect(
      segmentStops([
        { x: 0, kg: 80 },
        { x: 3, kg: 80 },
      ]),
    ).toBeNull()
    expect(segmentStops([{ x: 0, kg: 80 }])).toBeNull()
  })
})

describe('trend e arrivo stimato', () => {
  // −0,1 kg al giorno per 4 settimane: 85 → 82,3
  const losing = dailyWeights(
    Array.from({ length: 28 }, (_, i) => {
      const day = numDay(dayNum('2026-11-13') + i)
      return w(day, Math.round((85 - i * 0.1) * 100) / 100)
    }),
  )

  it('regressione sulle ultime 4 settimane', () => {
    const t = weightTrend(losing, '2026-12-10')!
    expect(t.slope).toBeCloseTo(-0.1, 5)
    expect(t.atToday).toBeCloseTo(82.3, 5)
    expect(weightTrend(losing.slice(-2), '2026-12-10')).toBeNull()
  })

  it('data di arrivo, già raggiunto, direzione sbagliata, pochi dati', () => {
    expect(estimateArrival(losing, 80, '2026-12-10')).toMatchObject({
      kind: 'date',
      day: '2027-01-02',
      days: 23,
      weeklyKg: -0.7,
    })
    expect(estimateArrival(losing, 83, '2026-12-10')).toEqual({ kind: 'reached' })
    expect(estimateArrival(losing, 90, '2026-12-10', 80)).toMatchObject({ kind: 'away' })
    expect(estimateArrival(losing.slice(-2), 80, '2026-12-10')).toEqual({ kind: 'needData' })
    expect(estimateArrival(losing, null, '2026-12-10')).toEqual({ kind: 'noGoal' })
  })

  it('statistiche della finestra', () => {
    const s = windowStats(losing, { from: '2026-12-03', to: '2026-12-10' })
    expect(s.change).toBe(-0.7)
    expect(s.weeklyChange).toBe(-0.7)
    expect(s.count).toBe(8)
    expect(windowStats(losing, { from: '2027-01-01', to: '2027-01-31' }).change).toBeNull()
  })
})
