import { describe, expect, it } from 'vitest'
import {
  checkinDueAt,
  logicalDayAt,
  msUntilCheck,
  notificationDay,
  type CheckinNotifyState,
} from './notifyLogic'

const state = (patch: Partial<CheckinNotifyState> = {}): CheckinNotifyState => ({
  enabled: true,
  time: '21:00',
  dayEndHour: 4,
  lastNotifiedDay: null,
  ...patch,
})
const at = (s: string) => new Date(s) // ora locale
const never = () => false

describe('logicalDayAt', () => {
  it('prima della fine giornata conta per il giorno prima', () => {
    expect(logicalDayAt(at('2026-12-10T03:59'), 4)).toBe('2026-12-09')
    expect(logicalDayAt(at('2026-12-10T04:00'), 4)).toBe('2026-12-10')
    expect(logicalDayAt(at('2026-12-10T00:30'), 0)).toBe('2026-12-10')
  })
})

describe('checkinDueAt', () => {
  it('orario serale nello stesso giorno, orario dopo mezzanotte il giorno dopo', () => {
    expect(checkinDueAt('2026-12-10', '21:00', 4)).toEqual(at('2026-12-10T21:00'))
    expect(checkinDueAt('2026-12-10', '01:30', 4)).toEqual(at('2026-12-11T01:30'))
  })
})

describe('notificationDay', () => {
  it('niente prima dell’orario, sì dopo', () => {
    expect(notificationDay(state(), at('2026-12-10T20:59'), never)).toBeNull()
    expect(notificationDay(state(), at('2026-12-10T21:00'), never)).toBe('2026-12-10')
    expect(notificationDay(state(), at('2026-12-10T23:30'), never)).toBe('2026-12-10')
  })

  it('non oltre la finestra di 3 ore', () => {
    expect(notificationDay(state(), at('2026-12-10T23:59'), never)).toBe('2026-12-10')
    expect(notificationDay(state(), at('2026-12-11T00:00'), never)).toBeNull()
    expect(notificationDay(state(), at('2026-12-11T02:00'), never)).toBeNull()
  })

  it('niente se disattivata, già fatto o già notificato', () => {
    const now = at('2026-12-10T21:30')
    expect(notificationDay(state({ enabled: false }), now, never)).toBeNull()
    expect(notificationDay(state(), now, (d) => d === '2026-12-10')).toBeNull()
    expect(notificationDay(state({ lastNotifiedDay: '2026-12-10' }), now, never)).toBeNull()
    expect(notificationDay(state({ lastNotifiedDay: '2026-12-09' }), now, never)).toBe('2026-12-10')
  })

  it('orario dopo mezzanotte resta del giorno logico prima', () => {
    const s = state({ time: '00:30' })
    expect(notificationDay(s, at('2026-12-11T00:45'), never)).toBe('2026-12-10')
  })
})

describe('msUntilCheck', () => {
  it('attesa fino all’orario, 0 se è già passato, null quando non serve più', () => {
    expect(msUntilCheck(state(), at('2026-12-10T20:00'), never)).toBe(3_600_000)
    expect(msUntilCheck(state(), at('2026-12-10T21:10'), never)).toBe(0)
    expect(msUntilCheck(state(), at('2026-12-11T00:10'), never)).toBeNull()
    expect(
      msUntilCheck(state({ lastNotifiedDay: '2026-12-10' }), at('2026-12-10T20:00'), never),
    ).toBeNull()
  })
})
