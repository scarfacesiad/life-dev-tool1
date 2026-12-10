import { db } from './db'
import { SEED_UPDATED_AT } from './ids'
import { repos } from './repo'
import { setSetting } from './settings'
import { rawTransaction } from './stamp'

beforeEach(async () => {
  await db.delete()
  await db.open()
})

const OLD = '2020-01-01T00:00:00.000Z'

test('i dati iniziali hanno id fissi e updatedAt "di fabbrica"', async () => {
  const cat = await db.moneyCategories.get('seed-money-expense-benzina-auto')
  expect(cat?.name).toBe('Benzina/Auto')
  expect(cat?.updatedAt).toBe(SEED_UPDATED_AT)
  expect((await db.addictions.get('seed-addiction-sigarette'))?.expenseCategoryId).toBe(
    'seed-money-expense-sigarette',
  )
  expect((await db.checkinQuestions.get('seed-question-giornata'))?.required).toBe(true)
  const cal = await db.settings.get('calendar')
  expect(cal?.updatedAt).toBe(SEED_UPDATED_AT)
  expect((cal?.value as { defaultCategoryId: string }).defaultCategoryId).toBe(
    'seed-calendar-lavoro',
  )
})

test('ogni scrittura dell’app riceve updatedAt = adesso, anche rimettendo una copia vecchia', async () => {
  const run = await repos.runs.add({ day: '2026-12-09', km: 5, durationSec: null, notes: '' })
  const before = Date.now()
  await db.runs.put({ ...run, updatedAt: OLD }) // es. "Annulla"
  const after = await db.runs.get(run.id)
  expect(Date.parse(after!.updatedAt)).toBeGreaterThanOrEqual(before - 5)

  await db.runs.add({ ...run, id: 'r2', updatedAt: OLD })
  expect((await db.runs.get('r2'))!.updatedAt).not.toBe(OLD)

  await db.runs.update('r2', { km: 7 })
  expect((await db.runs.get('r2'))!.updatedAt).not.toBe(OLD)
})

test('le transazioni raw tengono le date', async () => {
  await rawTransaction(db, async () => {
    await db.runs.put({
      id: 'x',
      day: '2026-12-01',
      km: 3,
      durationSec: null,
      notes: '',
      createdAt: OLD,
      updatedAt: OLD,
    })
    await db.runs.update('x', { km: 4 })
  })
  const x = await db.runs.get('x')
  expect(x).toMatchObject({ km: 4, updatedAt: OLD })
})

test('impostazioni: ora di modifica per campo', async () => {
  await setSetting('sleep', { targetHours: 7 })
  const first = await db.settings.get('sleep')
  expect(Object.keys(first!.fields!).sort()).toEqual(['targetBedtime', 'targetHours', 'targetWake'])

  await rawTransaction(db, async () => {
    await db.settings.put({
      ...first!,
      fields: { targetBedtime: OLD, targetHours: OLD, targetWake: OLD },
    })
  })
  await setSetting('sleep', { targetWake: '08:00' })
  const rec = await db.settings.get('sleep')
  expect(rec!.fields!.targetHours).toBe(OLD)
  expect(rec!.fields!.targetBedtime).toBe(OLD)
  expect(rec!.fields!.targetWake).not.toBe(OLD)
})
