import { formatEuro, normalizeDescription, parseEuro } from './money'

test('parseEuro', () => {
  expect(parseEuro('12,50')).toBe(1250)
  expect(parseEuro('12.50')).toBe(1250)
  expect(parseEuro('1.234,5')).toBe(123450)
  expect(parseEuro('1.500')).toBe(150000)
  expect(parseEuro('5 €')).toBe(500)
  expect(parseEuro('abc')).toBeNull()
  expect(parseEuro('')).toBeNull()
})

test('formatEuro', () => {
  expect(formatEuro(123450).replace(/\s/g, ' ')).toBe('1.234,50 €')
})

test('normalizeDescription', () => {
  expect(normalizeDescription('  Pacchetto   Sigarette ')).toBe('pacchetto sigarette')
})
