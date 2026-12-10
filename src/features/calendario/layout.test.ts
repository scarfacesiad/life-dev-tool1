import { describe, expect, it } from 'vitest'
import type { CalendarEvent } from '@/db/types'
import {
  daySegments,
  monthGridDays,
  occurrencesInRange,
  shiftDate,
  snapMinutes,
  textOn,
  viewDays,
  viewTitle,
} from './layout'

const ev = (id: string, start: string, end: string, allDay = false) =>
  ({
    id,
    title: id,
    start: new Date(start).toISOString(),
    end: new Date(end).toISOString(),
    allDay,
    rrule: null,
  }) as CalendarEvent

const segsOf = (list: CalendarEvent[], day: string) => {
  const occ = occurrencesInRange(
    list,
    new Date(`${day}T00:00`).toISOString(),
    new Date(`${day}T23:59`).toISOString(),
  )
  return Object.fromEntries(daySegments(occ, day).map((s) => [s.occ.event.id, s]))
}

describe('viste', () => {
  it('giorni delle viste', () => {
    expect(viewDays('week', '2026-12-10')).toEqual([
      '2026-12-07',
      '2026-12-08',
      '2026-12-09',
      '2026-12-10',
      '2026-12-11',
      '2026-12-12',
      '2026-12-13',
    ])
    expect(viewDays('3days', '2026-12-31')).toEqual(['2026-12-31', '2027-01-01', '2027-01-02'])
    expect(monthGridDays('2026-12')[0]).toBe('2026-11-30')
    expect(monthGridDays('2026-12')).toHaveLength(42)
  })
  it('navigazione e titolo', () => {
    expect(shiftDate('month', '2026-01-31', 1)).toBe('2026-02-01')
    expect(shiftDate('3days', '2026-12-10', -1)).toBe('2026-12-07')
    expect(viewTitle('week', '2026-12-10')).toBe('Dicembre 2026')
    expect(viewTitle('week', '2026-12-02')).toBe('Nov – dic 2026')
    expect(viewTitle('week', '2026-12-31')).toBe('Dic 2026 – gen 2027')
  })
})

describe('impaginazione eventi', () => {
  it('posizione in minuti', () => {
    const s = segsOf([ev('a', '2026-12-10T09:30', '2026-12-10T11:00')], '2026-12-10')
    expect([s.a.top, s.a.bottom, s.a.cols]).toEqual([570, 660, 1])
  })
  it('sovrapposti affiancati, poi si allarga', () => {
    const s = segsOf(
      [
        ev('a', '2026-12-10T09:00', '2026-12-10T11:00'),
        ev('b', '2026-12-10T10:00', '2026-12-10T12:00'),
        ev('c', '2026-12-10T11:00', '2026-12-10T12:00'),
        ev('d', '2026-12-10T14:00', '2026-12-10T15:00'),
      ],
      '2026-12-10',
    )
    expect([s.a.col, s.a.cols]).toEqual([0, 2])
    expect([s.b.col, s.b.cols]).toEqual([1, 2])
    expect([s.c.col, s.c.span]).toEqual([0, 1]) // c riusa la colonna 0 (a è finito)
    expect([s.d.col, s.d.cols, s.d.span]).toEqual([0, 1, 1])
  })
  it('allarga a destra se la colonna accanto è libera', () => {
    const s = segsOf(
      [
        ev('a', '2026-12-10T09:00', '2026-12-10T12:00'),
        ev('b', '2026-12-10T09:00', '2026-12-10T10:00'),
        ev('c', '2026-12-10T09:30', '2026-12-10T10:30'),
        ev('d', '2026-12-10T11:00', '2026-12-10T11:30'),
      ],
      '2026-12-10',
    )
    expect(s.a.cols).toBe(3)
    expect([s.d.col, s.d.span]).toEqual([1, 2])
  })
  it('evento a cavallo della mezzanotte diviso nei due giorni', () => {
    const list = [ev('n', '2026-12-10T23:00', '2026-12-11T07:00')]
    const d1 = segsOf(list, '2026-12-10')
    const d2 = segsOf(list, '2026-12-11')
    expect([d1.n.top, d1.n.bottom, d1.n.cutEnd]).toEqual([1380, 1440, true])
    expect([d2.n.top, d2.n.bottom, d2.n.cutStart]).toEqual([0, 420, true])
  })
  it('tutto il giorno non entra nella griglia oraria', () => {
    const s = segsOf([ev('x', '2026-12-10T00:00', '2026-12-11T00:00', true)], '2026-12-10')
    expect(s.x).toBeUndefined()
  })
})

describe('utilità', () => {
  it('snap 15 minuti e colore del testo', () => {
    expect(snapMinutes(608)).toBe(600)
    expect(snapMinutes(1439)).toBe(1425)
    expect(textOn('#F6BF26')).toBe('#1f1f1f')
    expect(textOn('#D50000')).toBe('#fff')
  })
})

describe('elenchi per giorno', () => {
  it('evento notturno solo nel giorno di inizio', async () => {
    const { listedOn } = await import('./layout')
    const o = {
      event: { allDay: false } as CalendarEvent,
      start: new Date('2026-12-10T23:30'),
      end: new Date('2026-12-11T07:00'),
    }
    expect(listedOn(o, '2026-12-10', '2026-12-01')).toBe(true)
    expect(listedOn(o, '2026-12-11', '2026-12-01')).toBe(false)
    expect(listedOn(o, '2026-12-11', '2026-12-11')).toBe(true)
  })
})
