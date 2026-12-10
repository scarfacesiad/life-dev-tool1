import { db } from '@/db/db'
import {
  addTodo,
  completionByDay,
  completionRate,
  completionStreak,
  deleteTodo,
  ensureRecurringForDay,
  moveTarget,
  moveTodo,
  saveRecurrence,
} from './api'

beforeEach(async () => {
  await db.delete()
  await db.open()
})

test('ricorrenti: generate una volta sola e non rigenerate dopo eliminazione', async () => {
  await saveRecurrence({ title: 'Letto', weekdays: null })
  await saveRecurrence({ title: 'Palestra', weekdays: [1, 3, 5] })
  await ensureRecurringForDay('2026-12-09') // mercoledì
  await ensureRecurringForDay('2026-12-09')
  let todos = await db.todos.where('day').equals('2026-12-09').toArray()
  expect(todos.map((t) => t.title).sort()).toEqual(['Letto', 'Palestra'])
  await ensureRecurringForDay('2026-12-10') // giovedì
  expect(await db.todos.where('day').equals('2026-12-10').count()).toBe(1)

  await deleteTodo(todos.find((t) => t.title === 'Letto')!)
  await ensureRecurringForDay('2026-12-09')
  todos = await db.todos.where('day').equals('2026-12-09').toArray()
  expect(todos.map((t) => t.title)).toEqual(['Palestra'])
})

test('sposta a domani crea una copia e marca l’originale', async () => {
  const t = await addTodo('2026-12-08', 'Chiamare Marco')
  expect(moveTarget('2026-12-08', '2026-12-09')).toBe('2026-12-09')
  expect(moveTarget('2026-12-01', '2026-12-09')).toBe('2026-12-09')
  expect(moveTarget('2026-12-09', '2026-12-09')).toBe('2026-12-10')
  await moveTodo(t, '2026-12-09')
  expect((await db.todos.get(t.id))?.status).toBe('moved')
  const copy = await db.todos.where('day').equals('2026-12-09').first()
  expect(copy?.title).toBe('Chiamare Marco')
  expect(copy?.status).toBe('open')
})

test('streak e percentuale di completamento', () => {
  const map = completionByDay([
    { day: '2026-12-09', status: 'open' },
    { day: '2026-12-08', status: 'done' },
    { day: '2026-12-08', status: 'moved' },
    { day: '2026-12-07', status: 'done' },
    { day: '2026-12-06', status: 'open' },
  ])
  expect(completionStreak(map, '2026-12-09')).toBe(2)
  expect(completionRate(map, '2026-12-09')).toBeCloseTo(2 / 3)
})
