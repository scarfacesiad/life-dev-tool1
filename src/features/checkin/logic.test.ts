import { describe, expect, it } from 'vitest'
import {
  bestCheckinStreak,
  canCheckin,
  checkinStreak,
  formatAnswer,
  isComplete,
  reminderDay,
} from './logic'

const at = (s: string) => new Date(s)

describe('check-in: completamento', () => {
  const qs = [
    { id: 'a', required: true, active: true },
    { id: 'b', required: true, active: true },
    { id: 'c', required: false, active: true },
    { id: 'd', required: true, active: false },
  ]
  it('servono tutte le obbligatorie attive', () => {
    expect(isComplete({ a: { value: 3 } }, qs)).toBe(false)
    expect(isComplete({ a: { value: 3 }, b: { value: 0 } }, qs)).toBe(true)
    expect(isComplete({ a: { value: 3 }, b: { value: '  ' } }, qs)).toBe(false)
  })
})

describe('check-in: ritardo e promemoria', () => {
  it('il check-in di ieri si può fare fino alle 12:00', () => {
    expect(canCheckin('2026-12-09', '2026-12-10', at('2026-12-10T11:59:00'))).toBe(true)
    expect(canCheckin('2026-12-09', '2026-12-10', at('2026-12-10T12:00:00'))).toBe(false)
    expect(canCheckin('2026-12-08', '2026-12-10', at('2026-12-10T08:00:00'))).toBe(false)
    expect(canCheckin('2026-12-11', '2026-12-10', at('2026-12-10T08:00:00'))).toBe(false)
  })

  it('promemoria dopo l’orario, solo se non fatto', () => {
    const none = new Set<string>()
    expect(
      reminderDay('2026-12-10', '21:00', new Set(['2026-12-09']), at('2026-12-10T20:59:00')),
    ).toBe(null)
    expect(
      reminderDay('2026-12-10', '21:00', new Set(['2026-12-09']), at('2026-12-10T21:00:00')),
    ).toBe('2026-12-10')
    expect(
      reminderDay(
        '2026-12-10',
        '21:00',
        new Set(['2026-12-09', '2026-12-10']),
        at('2026-12-10T22:00:00'),
      ),
    ).toBe(null)
    // alle 01:30 il giorno logico è ancora il 10
    expect(reminderDay('2026-12-10', '21:00', none, at('2026-12-11T01:30:00'))).toBe('2026-12-10')
    // la mattina dopo: ieri non fatto → promemoria per ieri
    expect(reminderDay('2026-12-11', '21:00', none, at('2026-12-11T09:00:00'))).toBe('2026-12-10')
    expect(reminderDay('2026-12-11', '21:00', none, at('2026-12-11T13:00:00'))).toBe(null)
  })
})

describe('check-in: streak', () => {
  const done = new Set(['2026-12-06', '2026-12-07', '2026-12-08', '2026-12-09'])
  it('oggi non ancora fatto non rompe la serie', () => {
    expect(checkinStreak(done, '2026-12-10')).toBe(4)
    expect(checkinStreak(new Set([...done, '2026-12-10']), '2026-12-10')).toBe(5)
    expect(checkinStreak(done, '2026-12-11')).toBe(0)
  })
  it('record', () => {
    expect(bestCheckinStreak(new Set(['2026-11-01', '2026-11-02', '2026-11-05', ...done]))).toBe(4)
    expect(bestCheckinStreak(new Set())).toBe(0)
  })
})

describe('check-in: formattazione', () => {
  it('risposte', () => {
    expect(formatAnswer('scale5', { value: 4 })).toBe('🙂 4/5')
    expect(formatAnswer('yesPartialNo', { value: 1 })).toBe('In parte')
    expect(formatAnswer('text', { value: '' })).toBe('—')
  })
})
