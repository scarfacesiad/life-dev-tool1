import { describe, expect, it } from 'vitest'
import type { Checkin, CheckinQuestion } from '@/db/types'
import {
  averagesByQuestion,
  bestWorstWeekday,
  chartRows,
  heatmapCells,
  normalize,
  periodRange,
  shiftAnchor,
} from './stats'

const q = (id: string, type: CheckinQuestion['type']) => ({ id, type }) as CheckinQuestion
const c = (day: string, answers: Record<string, number>): Checkin =>
  ({
    id: day,
    day,
    answers: Object.fromEntries(Object.entries(answers).map(([k, v]) => [k, { value: v }])),
    completedAt: day,
  }) as Checkin

describe('normalizzazione 1–10', () => {
  it('scala 1–5 lineare', () => {
    expect(normalize('scale5', 1)).toBe(1)
    expect(normalize('scale5', 3)).toBe(5.5)
    expect(normalize('scale5', 5)).toBe(10)
  })
  it('altri tipi', () => {
    expect(normalize('slider10', 7)).toBe(7)
    expect(normalize('yesPartialNo', 2)).toBe(10)
    expect(normalize('yesPartialNo', 1)).toBe(5.5)
    expect(normalize('yesno', 0)).toBe(1)
    expect(normalize('text', 3)).toBe(null)
    expect(normalize('scale5', null)).toBe(null)
  })
})

describe('periodi', () => {
  it('settimana lun–dom, mese, 3 mesi', () => {
    expect(periodRange('week', '2026-12-10')).toEqual({ from: '2026-12-07', to: '2026-12-13' })
    expect(periodRange('month', '2026-12-10')).toEqual({ from: '2026-12-01', to: '2026-12-31' })
    expect(periodRange('quarter', '2026-02-10')).toEqual({ from: '2025-12-01', to: '2026-02-28' })
    expect(shiftAnchor('quarter', '2026-12-10', -1)).toBe('2026-09-01')
    expect(shiftAnchor('week', '2026-12-10', 1)).toBe('2026-12-17')
  })
})

describe('serie e medie', () => {
  const qs = [q('g', 'scale5'), q('e', 'slider10')]
  const list = [c('2026-12-07', { g: 5, e: 8 }), c('2026-12-09', { g: 1 })]
  it('righe del grafico con buchi', () => {
    const rows = chartRows(list, qs, '2026-12-07', '2026-12-09')
    expect(rows.map((r) => r.g)).toEqual([10, null, 1])
    expect(rows.map((r) => r.e)).toEqual([8, null, null])
  })
  it('medie solo sulle risposte presenti', () => {
    expect(averagesByQuestion(list, qs)).toEqual({ g: 5.5, e: 8 })
  })
  it('giorno della settimana migliore/peggiore', () => {
    const r = bestWorstWeekday(
      [c('2026-12-07', { g: 5 }), c('2026-12-14', { g: 3 }), c('2026-12-09', { g: 1 })],
      qs[0],
    )
    expect(r?.best.weekday).toBe(1) // lunedì: media 7,75
    expect(r?.worst.weekday).toBe(3)
    expect(bestWorstWeekday([c('2026-12-07', { g: 5 })], qs[0])).toBe(null)
  })
})

describe('heatmap', () => {
  it('celle vuote prima del primo giorno (settimana da lunedì)', () => {
    const cells = heatmapCells('2026-12', [c('2026-12-02', { g: 4 })], q('g', 'scale5'))
    expect(cells[0]).toBe(null) // 1 dicembre 2026 è martedì
    expect(cells[1]?.day).toBe('2026-12-01')
    expect(cells[2]?.score).toBe(7.75)
    expect(cells.length).toBe(1 + 31)
  })
})
