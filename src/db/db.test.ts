import { db } from './db'
import { repos } from './repo'
import { getSetting, setSetting } from './settings'

beforeEach(async () => {
  await db.delete()
  await db.open()
})

test('al primo avvio crea i dati di default', async () => {
  const addictions = await db.addictions.orderBy('order').toArray()
  expect(addictions.map((a) => a.name)).toEqual(['Sigarette', 'Canne', 'Scrolling telefono', 'PlayStation'])
  expect(await db.moneyCategories.where('type').equals('expense').count()).toBe(8)
  expect(await db.moneyCategories.where('type').equals('income').count()).toBe(4)
  expect(await db.calendarCategories.count()).toBe(5)
  expect(await db.checkinQuestions.count()).toBe(5)
  const sig = addictions[0]
  const cat = await db.moneyCategories.get(sig.expenseCategoryId!)
  expect(cat?.name).toBe('Sigarette')
})

test('repository: add, update, remove con tombstone', async () => {
  const run = await repos.runs.add({ day: '2026-12-09', km: 5.3, durationSec: 1800, notes: '' })
  expect(run.id).toBeTruthy()
  await repos.runs.update(run.id, { km: 6 })
  expect((await db.runs.get(run.id))?.km).toBe(6)
  await repos.runs.remove(run.id)
  expect(await db.runs.get(run.id)).toBeUndefined()
  expect((await db.tombstones.get(run.id))?.table).toBe('runs')
})

test('impostazioni con default e merge', async () => {
  expect((await getSetting('sleep')).targetHours).toBe(8)
  await setSetting('sleep', { targetHours: 7.5 })
  const s = await getSetting('sleep')
  expect(s.targetHours).toBe(7.5)
  expect(s.targetBedtime).toBe('23:30')
})
