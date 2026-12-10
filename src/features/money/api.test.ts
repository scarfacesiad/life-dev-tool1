import { db } from '@/db/db'
import type { RecurringTransaction, Transaction } from '@/db/types'
import {
  addCategory,
  buildDescriptionIndex,
  confirmRecurring,
  deleteRecurring,
  dueRecurring,
  filterTransactions,
  groupByDay,
  recurringDayInMonth,
  saveRecurring,
  saveTransaction,
  skipRecurring,
  suggestDescriptions,
  totals,
} from './api'

beforeEach(async () => {
  await db.delete()
  await db.open()
})

const tx = (p: Partial<Transaction>): Transaction => ({
  id: Math.random().toString(36),
  createdAt: '2026-12-01T10:00:00.000Z',
  updatedAt: '2026-12-01T10:00:00.000Z',
  type: 'expense',
  amount: 100,
  day: '2026-12-01',
  categoryId: 'cibo',
  description: '',
  descriptionKey: '',
  recurringId: null,
  ...p,
})

test('suggerimenti: raggruppa per descrizione normalizzata e ordina per frequenza', () => {
  const list = [
    tx({ description: 'Monster', descriptionKey: 'monster', day: '2026-12-01' }),
    tx({
      description: 'monster ',
      descriptionKey: 'monster',
      day: '2026-12-03',
      categoryId: 'svago',
    }),
    tx({
      description: 'Pacchetto sigarette',
      descriptionKey: 'pacchetto sigarette',
      day: '2026-12-02',
    }),
    tx({ description: 'Mozzarella', descriptionKey: 'mozzarella', day: '2026-12-04' }),
  ]
  const index = buildDescriptionIndex(list)
  expect(index[0]).toMatchObject({
    key: 'monster',
    count: 2,
    description: 'monster',
    categoryId: 'svago',
  })

  expect(suggestDescriptions(index, 'mo').map((s) => s.key)).toEqual(['monster', 'mozzarella'])
  // corrispondenza a inizio parola prima di quella interna
  expect(suggestDescriptions(index, 'sig').map((s) => s.key)).toEqual(['pacchetto sigarette'])
  expect(suggestDescriptions(index, 'ster').map((s) => s.key)).toEqual(['monster'])
  // testo identico: nessun suggerimento inutile
  expect(suggestDescriptions(index, 'Monster')).toEqual([])
  // senza testo: i più usati
  expect(suggestDescriptions(index, '', 2).map((s) => s.key)).toEqual(['monster', 'mozzarella'])
})

test('filtri, totali e raggruppamento per giorno', () => {
  const list = [
    tx({ day: '2026-12-05', type: 'income', amount: 50000, categoryId: 'salone' }),
    tx({ day: '2026-12-05', amount: 350 }),
    tx({ day: '2026-12-02', amount: 2000, categoryId: 'benzina' }),
  ]
  expect(filterTransactions(list, { type: 'expense', categoryId: 'all' })).toHaveLength(2)
  expect(filterTransactions(list, { type: 'all', categoryId: 'benzina' })).toHaveLength(1)
  expect(totals(list)).toEqual({ income: 50000, expense: 2350, balance: 47650 })
  const groups = groupByDay(list)
  expect(groups.map((g) => [g.day, g.net])).toEqual([
    ['2026-12-05', 49650],
    ['2026-12-02', -2000],
  ])
})

test('saveTransaction salva la descrizione normalizzata', async () => {
  const t = await saveTransaction({
    type: 'expense',
    amount: 250,
    day: '2026-12-09',
    categoryId: 'x',
    description: '  Monster   Energy ',
  })
  const saved = await db.transactions.get(t.id)
  expect(saved).toMatchObject({ description: 'Monster   Energy', descriptionKey: 'monster energy' })
})

test('addCategory non duplica e sceglie un colore libero', async () => {
  const a = await addCategory('expense', 'Regali', '🎁')
  const b = await addCategory('expense', ' regali ', '🎁')
  expect(b.id).toBe(a.id)
  const expense = (await db.moneyCategories.toArray()).filter((c) => c.type === 'expense')
  expect(new Set(expense.map((c) => c.color)).size).toBe(expense.length)
})

test('ricorrenze: giorno nel mese, scadenza, conferma e salto', async () => {
  expect(recurringDayInMonth(31, '2026-02')).toBe('2026-02-28')
  expect(recurringDayInMonth(5, '2026-12')).toBe('2026-12-05')

  const r = (await saveRecurring({
    type: 'expense',
    amount: 40000,
    categoryId: 'casa',
    description: 'Affitto',
    dayOfMonth: 5,
  })) as RecurringTransaction
  const list = async () => db.recurringTransactions.toArray()

  expect(dueRecurring(await list(), '2026-12-04')).toHaveLength(0)
  expect(dueRecurring(await list(), '2026-12-05')).toHaveLength(1)

  await confirmRecurring(r, '2026-12-09')
  const txs = await db.transactions.toArray()
  expect(txs).toHaveLength(1)
  expect(txs[0]).toMatchObject({
    day: '2026-12-05',
    amount: 40000,
    recurringId: r.id,
    descriptionKey: 'affitto',
  })
  expect(dueRecurring(await list(), '2026-12-20')).toHaveLength(0)
  expect(dueRecurring(await list(), '2027-01-05')).toHaveLength(1)

  const [updated] = await list()
  await skipRecurring(updated, '2027-01-06')
  expect(dueRecurring(await list(), '2027-01-31')).toHaveLength(0)
  expect(await db.transactions.count()).toBe(1)

  // eliminando la ricorrenza i movimenti restano, scollegati
  await deleteRecurring(updated)
  expect(await db.recurringTransactions.count()).toBe(0)
  expect((await db.transactions.toArray())[0].recurringId).toBeNull()
})
