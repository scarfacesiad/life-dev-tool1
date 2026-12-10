import { db } from '@/db/db'
import { repos } from '@/db/repo'
import { getSetting } from '@/db/settings'
import {
  deleteCalendarCategory,
  deleteMoneyCategory,
  DuplicateNameError,
  saveMoneyCategory,
} from './api'

beforeEach(async () => {
  await db.delete()
  await db.open()
})

const expense = async (name: string) =>
  (await db.moneyCategories.toArray()).find((c) => c.type === 'expense' && c.name === name)!

test('eliminare una categoria usata sposta i movimenti, la dipendenza e si annulla', async () => {
  const sig = await expense('Sigarette')
  const altro = await expense('Altro')
  const tx = await repos.transactions.add({
    type: 'expense',
    amount: 600,
    day: '2026-12-10',
    categoryId: sig.id,
    description: 'Pacchetto',
    descriptionKey: 'pacchetto',
    recurringId: null,
  })
  await expect(deleteMoneyCategory(sig, null)).rejects.toThrow()

  const undo = await deleteMoneyCategory(sig, altro.id)
  expect(await db.moneyCategories.get(sig.id)).toBeUndefined()
  expect((await db.transactions.get(tx.id))?.categoryId).toBe(altro.id)
  const cigs = (await db.addictions.toArray()).find((a) => a.name === 'Sigarette')!
  expect(cigs.expenseCategoryId).toBe(altro.id)

  await undo()
  expect(await db.moneyCategories.get(sig.id)).toBeTruthy()
  expect(await db.tombstones.get(sig.id)).toBeUndefined()
  expect((await db.transactions.get(tx.id))?.categoryId).toBe(sig.id)
  expect((await db.addictions.get(cigs.id))?.expenseCategoryId).toBe(sig.id)
})

test('nomi doppi rifiutati (senza distinguere maiuscole), stesso nome ok tra entrate e uscite', async () => {
  await expect(
    saveMoneyCategory('expense', { name: ' cibo ', emoji: '', color: '#000000' }),
  ).rejects.toBeInstanceOf(DuplicateNameError)
  await saveMoneyCategory('income', { name: 'Cibo', emoji: '', color: '#000000' })
  const inc = (await db.moneyCategories.orderBy('order').toArray()).filter(
    (c) => c.type === 'income',
  )
  expect(inc.at(-1)?.name).toBe('Cibo')
  expect(inc.at(-1)?.order).toBe(4)
})

test('eliminare la categoria predefinita del calendario', async () => {
  const cats = await db.calendarCategories.orderBy('order').toArray()
  const lavoro = cats[0]
  expect((await getSetting('calendar')).defaultCategoryId).toBe(lavoro.id)
  const ev = await repos.events.add({
    title: 'Riunione',
    start: '2026-12-10T09:00:00.000Z',
    end: '2026-12-10T10:00:00.000Z',
    allDay: false,
    categoryId: lavoro.id,
    description: '',
    rrule: null,
    exdates: [],
    seriesId: null,
    originalStart: null,
    todoId: null,
    workoutSessionId: null,
  })
  const undo = await deleteCalendarCategory(lavoro, null)
  expect((await db.events.get(ev.id))?.categoryId).toBeNull()
  expect((await getSetting('calendar')).defaultCategoryId).toBeNull()
  await undo()
  expect((await db.events.get(ev.id))?.categoryId).toBe(lavoro.id)
  expect((await getSetting('calendar')).defaultCategoryId).toBe(lavoro.id)
})
