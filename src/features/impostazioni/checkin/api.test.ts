import { db } from '@/db/db'
import { deleteQuestion, keepsOneRequired, restoreDefaultQuestions, saveQuestion } from './api'

beforeEach(async () => {
  await db.delete()
  await db.open()
})

test('serve almeno una domanda attiva obbligatoria', () => {
  const qs = [
    { id: 'a', active: true, required: true },
    { id: 'b', active: true, required: false },
  ]
  expect(keepsOneRequired(qs, 'a', { active: false })).toBe(false)
  expect(keepsOneRequired(qs, 'a', { required: false })).toBe(false)
  expect(keepsOneRequired(qs, 'a', 'delete')).toBe(false)
  expect(keepsOneRequired(qs, 'b', { required: true })).toBe(true)
  expect(keepsOneRequired([...qs, { id: 'c', active: true, required: true }], 'a', 'delete')).toBe(
    true,
  )
})

test('nuova domanda in fondo; testo senza grafico né campo extra', async () => {
  await saveQuestion({
    text: '  Hai letto?  ',
    type: 'text',
    required: false,
    extraTextLabel: 'Cosa',
    showAddictionSummary: false,
    inChart: true,
  })
  const last = (await db.checkinQuestions.orderBy('order').toArray()).at(-1)!
  expect(last.text).toBe('Hai letto?')
  expect(last.order).toBe(5)
  expect(last.inChart).toBe(false)
  expect(last.extraTextLabel).toBeNull()
  expect(last.active).toBe(true)
})

test('ripristino delle domande predefinite', async () => {
  const qs = await db.checkinQuestions.orderBy('order').toArray()
  await deleteQuestion(qs[4])
  await db.checkinQuestions.update(qs[1].id, { active: false })
  expect(await restoreDefaultQuestions()).toBe(1)
  const after = await db.checkinQuestions.toArray()
  expect(after).toHaveLength(5)
  expect(after.every((q) => q.active)).toBe(true)
  expect(after.find((q) => q.builtinKey === 'gratitudine')).toBeTruthy()
})
