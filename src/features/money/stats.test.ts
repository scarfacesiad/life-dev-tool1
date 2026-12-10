import type { Transaction } from '@/db/types'
import { byCategory, incomeSplit, monthsSeries, weeklyInsights } from './stats'

let n = 0
const tx = (p: Partial<Transaction>): Transaction => ({
  id: String(++n),
  createdAt: `2026-12-01T10:00:${String(n).padStart(2, '0')}.000Z`,
  updatedAt: '2026-12-01T10:00:00.000Z',
  type: 'expense',
  amount: 100,
  day: '2026-12-09',
  categoryId: 'cibo',
  description: '',
  descriptionKey: '',
  recurringId: null,
  ...p,
})
const exp = (day: string, amount: number, description: string, categoryId = 'cibo') =>
  tx({
    day,
    amount,
    description,
    descriptionKey: description.trim().toLowerCase().replace(/\s+/g, ' '),
    categoryId,
  })

// settimana di mercoledì 9/12/2026: lun 7 – dom 13; precedente: 30/11 – 6/12
const list = [
  exp('2026-12-07', 250, 'Monster'),
  exp('2026-12-08', 250, 'monster '),
  exp('2026-12-10', 250, 'Monster', 'svago'),
  exp('2026-12-09', 4500, 'Benzina', 'auto'),
  exp('2026-12-13', 520, 'Pacchetto sigarette', 'sigarette'),
  exp('2026-12-12', 520, 'Pacchetto sigarette', 'sigarette'),
  exp('2026-12-14', 9999, 'Fuori settimana', 'auto'), // lunedì successivo
  exp('2026-12-03', 3000, 'Benzina', 'auto'), // settimana precedente
  exp('2026-12-01', 800, 'Pizza'),
  tx({ type: 'income', day: '2026-12-09', amount: 100000, categoryId: 'salone' }),
]

test('box settimanale: spesa più grande, acquisto più frequente, categoria top', () => {
  const w = weeklyInsights(list, '2026-12-09')
  expect(w.weekStart).toBe('2026-12-07')
  expect(w.weekEnd).toBe('2026-12-13')
  expect(w.total).toBe(250 * 3 + 4500 + 520 * 2)
  expect(w.previousTotal).toBe(3800)
  expect(w.count).toBe(6)
  expect(w.biggest?.description).toBe('Benzina')
  // Monster 3 volte (minuscole/spazi ignorati) batte le sigarette 2 volte
  expect(w.frequent).toEqual({ key: 'monster', description: 'Monster', count: 3, total: 750 })
  expect(w.topCategory).toEqual({
    categoryId: 'auto',
    amount: 4500,
    previousAmount: 3000,
    change: 50,
  })
})

test('box settimanale: settimana vuota e acquisti singoli', () => {
  const empty = weeklyInsights(list, '2026-11-20')
  expect(empty.biggest).toBeNull()
  expect(empty.frequent).toBeNull()
  expect(empty.topCategory).toBeNull()

  const single = weeklyInsights(
    [exp('2026-12-08', 300, 'Caffè'), exp('2026-12-09', 200, 'Pane')],
    '2026-12-09',
  )
  expect(single.frequent).toBeNull()
  expect(single.topCategory?.change).toBeNull() // niente nella settimana prima
})

test('torta principale, categorie e ultimi 6 mesi', () => {
  expect(incomeSplit(100000, 30000)).toMatchObject({
    over: false,
    spent: 30000,
    left: 70000,
    ratio: 0.3,
  })
  expect(incomeSplit(50000, 60000)).toMatchObject({
    over: true,
    spent: 50000,
    left: 0,
    overBy: 10000,
  })
  expect(incomeSplit(0, 100).ratio).toBeNull()

  expect(byCategory(list, 'expense').map((c) => [c.categoryId, c.amount])).toEqual([
    ['auto', 9999 + 4500 + 3000],
    ['cibo', 250 * 2 + 800],
    ['sigarette', 1040],
    ['svago', 250],
  ])

  const series = monthsSeries(
    [...list, exp('2026-07-15', 1000, 'x'), exp('2026-06-30', 5, 'fuori')],
    '2026-12',
  )
  expect(series.map((r) => r.month)).toEqual([
    '2026-07',
    '2026-08',
    '2026-09',
    '2026-10',
    '2026-11',
    '2026-12',
  ])
  expect(series[0]).toEqual({ month: '2026-07', income: 0, expense: 1000 })
  expect(series[5].income).toBe(100000)
})
