import { minutesToTime, normalizeTime, timeToMinutes } from './time'

test('normalizeTime', () => {
  expect(normalizeTime('930')).toBe('09:30')
  expect(normalizeTime('2130')).toBe('21:30')
  expect(normalizeTime('21')).toBe('21:00')
  expect(normalizeTime('7:5')).toBe('07:50')
  expect(normalizeTime('23.45')).toBe('23:45')
  expect(normalizeTime('2460')).toBeNull()
  expect(normalizeTime('')).toBeNull()
})

test('conversioni minuti', () => {
  expect(timeToMinutes('01:30')).toBe(90)
  expect(minutesToTime(-30)).toBe('23:30')
  expect(minutesToTime(1500)).toBe('01:00')
})
