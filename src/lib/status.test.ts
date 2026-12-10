import { limitTone } from './status'

test('limitTone', () => {
  expect(limitTone(3, 5)).toBe('ok')
  expect(limitTone(4, 5)).toBe('warn')
  expect(limitTone(5, 5)).toBe('warn')
  expect(limitTone(6, 5)).toBe('over')
  expect(limitTone(600, 600, false)).toBe('over')
  expect(limitTone(10, null)).toBe('ok')
})
