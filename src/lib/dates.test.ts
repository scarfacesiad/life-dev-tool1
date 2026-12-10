import { addDaysKey, formatDate, formatMinutes, logicalDay, monthDaysKeys, setDayEndHour, weekDaysKeys, weekStartKey, weekdayOf } from './dates'

afterEach(() => setDayEndHour(4))

test('una sigaretta all’01:30 conta per il giorno prima', () => {
  expect(logicalDay(new Date(2026, 11, 10, 1, 30))).toBe('2026-12-09')
  expect(logicalDay(new Date(2026, 11, 10, 4, 0))).toBe('2026-12-10')
  expect(logicalDay(new Date(2026, 11, 10, 3, 59))).toBe('2026-12-09')
})

test('fine giornata configurabile', () => {
  setDayEndHour(0)
  expect(logicalDay(new Date(2026, 11, 10, 1, 30))).toBe('2026-12-10')
})

test('settimana da lunedì', () => {
  expect(weekStartKey('2026-12-09')).toBe('2026-12-07')
  expect(weekStartKey('2026-12-13')).toBe('2026-12-07')
  expect(weekDaysKeys('2026-12-09')).toHaveLength(7)
  expect(weekdayOf('2026-12-13')).toBe(7)
})

test('utilità varie', () => {
  expect(addDaysKey('2026-12-31', 1)).toBe('2027-01-01')
  expect(monthDaysKeys('2026-02')).toHaveLength(28)
  expect(formatDate('2026-12-09')).toBe('09/12/2026')
  expect(formatMinutes(85)).toBe('1h 25m')
  expect(formatMinutes(45)).toBe('45m')
})

test('dayTimeToDate rispetta la fine giornata', async () => {
  const { dayTimeToDate } = await import('./dates')
  expect(dayTimeToDate('2026-12-09', '01:30').getDate()).toBe(10)
  expect(dayTimeToDate('2026-12-09', '22:00').getDate()).toBe(9)
  expect(logicalDay(dayTimeToDate('2026-12-09', '01:30'))).toBe('2026-12-09')
})
