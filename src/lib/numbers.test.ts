import { parseDecimal } from './numbers'

test('parseDecimal: virgola, punto decimale e punto delle migliaia', () => {
  expect(parseDecimal('5,3')).toBe(5.3)
  expect(parseDecimal('5.3')).toBe(5.3)
  expect(parseDecimal('1.500')).toBe(1500)
  expect(parseDecimal('1.500,5')).toBe(1500.5)
  expect(parseDecimal('12.345.678')).toBe(12345678)
  expect(parseDecimal('-2,5')).toBe(-2.5)
  expect(parseDecimal('')).toBeNull()
  expect(parseDecimal('abc')).toBeNull()
})
