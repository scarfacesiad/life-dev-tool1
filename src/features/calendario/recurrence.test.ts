import { describe, expect, it } from 'vitest'
import type { CalendarEvent } from '@/db/types'
import { formatTime, toDayKey } from '@/lib/dates'
import { occurrencesInRange } from './layout'
import {
  describeRepeat,
  expandSeries,
  formatRule,
  NO_REPEAT,
  parseRule,
  ruleFor,
  shiftRule,
} from './recurrence'

const iso = (s: string) => new Date(s).toISOString()
const series = (start: string, end: string, rrule: string, exdates: string[] = []) => ({
  start: iso(start),
  end: iso(end),
  rrule,
  exdates: exdates.map(iso),
  allDay: false,
})
const days = (list: { start: Date }[]) => list.map((o) => toDayKey(o.start))

describe('RRULE', () => {
  it('parse e format', () => {
    const r = parseRule('FREQ=WEEKLY;BYDAY=WE,MO;UNTIL=20261231T225959Z')!
    expect(r.freq).toBe('WEEKLY')
    expect(r.byDay).toEqual([1, 3])
    expect(r.until).toBe('2026-12-31T22:59:59.000Z')
    expect(formatRule(r)).toBe('FREQ=WEEKLY;BYDAY=MO,WE;UNTIL=20261231T225959Z')
    expect(parseRule('FREQ=YEARLY')).toBeNull()
    expect(parseRule(null)).toBeNull()
  })

  it('regola dal form', () => {
    const thu = new Date('2026-12-10T09:00')
    expect(ruleFor({ ...NO_REPEAT, freq: 'WEEKLY' }, thu)).toBe('FREQ=WEEKLY;BYDAY=TH')
    expect(ruleFor({ ...NO_REPEAT, freq: 'MONTHLY' }, thu)).toBe('FREQ=MONTHLY;BYMONTHDAY=10')
    expect(ruleFor(NO_REPEAT, thu)).toBeNull()
    expect(describeRepeat({ ...NO_REPEAT, freq: 'WEEKLY', byDay: [1, 2, 3, 4, 5] }, thu)).toBe(
      'Ogni giorno feriale (lun–ven)',
    )
    expect(describeRepeat({ ...NO_REPEAT, freq: 'WEEKLY' }, thu)).toBe('Ogni settimana il giovedì')
  })

  it('spostare la regola sposta i giorni', () => {
    expect(
      shiftRule('FREQ=WEEKLY;BYDAY=MO,SU', new Date('2026-12-07'), new Date('2026-12-08')),
    ).toBe('FREQ=WEEKLY;BYDAY=MO,TU')
    expect(
      shiftRule('FREQ=MONTHLY;BYMONTHDAY=10', new Date('2026-12-10'), new Date('2026-12-12')),
    ).toBe('FREQ=MONTHLY;BYMONTHDAY=12')
  })
})

describe('espansione', () => {
  it('settimanale: ogni settimana nello stesso giorno e orario', () => {
    const e = series('2026-12-03T18:00', '2026-12-03T19:30', 'FREQ=WEEKLY;BYDAY=TH')
    const occ = expandSeries(e, iso('2026-11-01T00:00'), iso('2027-01-01T00:00'))
    expect(days(occ)).toEqual([
      '2026-12-03',
      '2026-12-10',
      '2026-12-17',
      '2026-12-24',
      '2026-12-31',
    ])
    expect(occ.every((o) => formatTime(o.start) === '18:00' && formatTime(o.end) === '19:30')).toBe(
      true,
    )
  })

  it('ora legale: l’orario locale resta lo stesso', () => {
    const e = series('2027-03-18T18:00', '2027-03-18T19:00', 'FREQ=WEEKLY;BYDAY=TH')
    const occ = expandSeries(e, iso('2027-03-15T00:00'), iso('2027-04-10T00:00'))
    expect(occ.map((o) => formatTime(o.start))).toEqual(['18:00', '18:00', '18:00', '18:00'])
  })

  it('giorni specifici, esclusioni e UNTIL', () => {
    const e = series(
      '2026-12-07T07:00',
      '2026-12-07T08:00',
      'FREQ=WEEKLY;BYDAY=MO,WE,FR;UNTIL=20261216T235959Z',
      ['2026-12-09T07:00'],
    )
    const occ = expandSeries(e, iso('2026-12-01T00:00'), iso('2027-01-01T00:00'))
    expect(days(occ)).toEqual(['2026-12-07', '2026-12-11', '2026-12-14', '2026-12-16'])
  })

  it('mensile: salta i mesi senza quel giorno', () => {
    const e = series('2027-01-31T10:00', '2027-01-31T11:00', 'FREQ=MONTHLY;BYMONTHDAY=31')
    const occ = expandSeries(e, iso('2027-01-01T00:00'), iso('2027-06-01T00:00'))
    expect(days(occ)).toEqual(['2027-01-31', '2027-03-31', '2027-05-31'])
  })

  it('giornaliera notturna: compare anche se iniziata il giorno prima del periodo', () => {
    const e = series('2026-12-01T23:00', '2026-12-02T07:00', 'FREQ=DAILY')
    const occ = expandSeries(e, iso('2026-12-10T00:00'), iso('2026-12-11T00:00'))
    expect(days(occ)).toEqual(['2026-12-09', '2026-12-10'])
  })

  it('occorrenze con chiave unica e serie prima del periodo', () => {
    const e = {
      ...series('2026-01-05T09:00', '2026-01-05T10:00', 'FREQ=DAILY'),
      id: 's',
      title: 'x',
      seriesId: null,
    } as unknown as CalendarEvent
    const occ = occurrencesInRange([e], iso('2026-12-07T00:00'), iso('2026-12-14T00:00'))
    expect(occ).toHaveLength(7)
    expect(new Set(occ.map((o) => o.key)).size).toBe(7)
  })
})
