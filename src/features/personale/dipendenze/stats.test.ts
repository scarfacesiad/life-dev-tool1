import { bestStreak, dailyAverage, dailySeries, streakUnderLimit, totalsByDay, weekComparison } from './stats'

const today = '2026-12-09'
const totals = totalsByDay([
  { day: '2026-12-09', amount: 2 },
  { day: '2026-12-08', amount: 3 },
  { day: '2026-12-07', amount: 7 },
  { day: '2026-12-06', amount: 4 },
  { day: '2026-12-01', amount: 10 },
  { day: '2026-11-30', amount: 4 },
])

test('serie e media', () => {
  const s = dailySeries(totals, today, 7)
  expect(s).toHaveLength(7)
  expect(s[0].day).toBe('2026-12-03')
  expect(s[6].total).toBe(2)
  // dal 2026-12-06: 4,7,3,2 → 16/4
  expect(dailyAverage(s, '2026-12-06')).toBe(4)
})

test('confronto settimanale', () => {
  const c = weekComparison(totals, today)
  expect(c.current).toBe(16)
  expect(c.previous).toBe(14)
  expect(c.change).toBeCloseTo(14.2857, 3)
})

test('streak sotto il limite', () => {
  expect(streakUnderLimit(totals, 5, today, '2026-11-30')).toBe(2)
  expect(streakUnderLimit(totals, 1, today, '2026-11-30')).toBe(0)
  // senza limite = giorni a zero
  expect(streakUnderLimit(new Map(), null, today, '2026-12-05')).toBe(5)
  expect(bestStreak(totals, 5, today, '2026-11-30')).toBe(5) // 2-6 dicembre: 0,0,0,0,4
})
