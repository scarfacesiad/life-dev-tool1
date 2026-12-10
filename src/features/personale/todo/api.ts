import { db } from '@/db/db'
import { useLive } from '@/db/hooks'
import { nowIso } from '@/db/ids'
import { repos } from '@/db/repo'
import type { DayKey, ID, Todo, TodoRecurrence, Weekday } from '@/db/types'
import { addDaysKey, WEEKDAY_SHORT, weekdayOf } from '@/lib/dates'

// ---------- Letture ----------

export function useTodos(day: DayKey) {
  return useLive(
    () => db.todos.where('[day+order]').between([day, -Infinity], [day, Infinity]).toArray(),
    [day],
    [] as Todo[],
  )
}

export function useRecurrences() {
  return useLive(
    async () => (await db.todoRecurrences.toArray()).sort((a, b) => a.order - b.order),
    [],
    [] as TodoRecurrence[],
  )
}

export function recurrenceAppliesTo(r: TodoRecurrence, day: DayKey) {
  if (!r.active || day < r.startDay || r.skipDays.includes(day)) return false
  return r.weekdays == null || r.weekdays.includes(weekdayOf(day))
}

// ---------- Ricorrenze ----------

/** Id dell'istanza di una to-do ricorrente in un giorno. */
export const recurringTodoId = (recurrenceId: ID, day: DayKey) => `${recurrenceId}:${day}`

/** Crea le istanze delle to-do ricorrenti per il giorno (idempotente). */
export async function ensureRecurringForDay(day: DayKey) {
  await db.transaction('rw', db.todos, db.todoRecurrences, async () => {
    const recs = (await db.todoRecurrences.toArray()).filter((r) => recurrenceAppliesTo(r, day))
    if (!recs.length) return
    const existing = await db.todos.where('day').equals(day).toArray()
    const have = new Set(existing.map((t) => t.recurrenceId).filter(Boolean))
    let order = existing.reduce((m, t) => Math.max(m, t.order), -1) + 1
    const toAdd = recs
      .filter((r) => !have.has(r.id))
      .sort((a, b) => a.order - b.order)
      .map((r) => ({
        // id fisso: due dispositivi che generano la stessa istanza creano lo stesso record (sync)
        id: recurringTodoId(r.id, day),
        day,
        title: r.title,
        status: 'open' as const,
        doneAt: null,
        order: order++,
        recurrenceId: r.id,
        movedTo: null,
        eventId: null,
      }))
    // l'istanza può già esistere staccata dalla ricorrenza (o arrivare dalla sync): non si duplica
    const present = new Set(
      (await db.todos.bulkGet(toAdd.map((t) => t.id))).filter(Boolean).map((t) => t!.id),
    )
    const fresh = toAdd.filter((t) => !present.has(t.id))
    if (fresh.length) await repos.todos.bulkAdd(fresh)
  })
}

export async function saveRecurrence(
  data: { title: string; weekdays: Weekday[] | null },
  existing?: TodoRecurrence,
  startDay?: DayKey,
) {
  if (existing) {
    await repos.todoRecurrences.update(existing.id, data)
    return existing.id
  }
  const count = await db.todoRecurrences.count()
  const rec = await repos.todoRecurrences.add({
    ...data,
    active: true,
    startDay: startDay ?? '0000-01-01',
    order: count,
    skipDays: [],
  })
  return rec.id
}

export async function deleteRecurrence(id: ID) {
  // le istanze già create restano nello storico, ma non sono più collegate
  const instances = await db.todos.where('recurrenceId').equals(id).toArray()
  await db.transaction('rw', db.todos, db.todoRecurrences, db.tombstones, async () => {
    for (const t of instances) await repos.todos.update(t.id, { recurrenceId: null })
    await repos.todoRecurrences.remove(id)
  })
}

// ---------- To-do ----------

export async function addTodo(day: DayKey, title: string, recurrenceId: ID | null = null) {
  const last = await db.todos.where('[day+order]').between([day, -Infinity], [day, Infinity]).last()
  return repos.todos.add({
    day,
    title: title.trim(),
    status: 'open',
    doneAt: null,
    order: (last?.order ?? -1) + 1,
    recurrenceId,
    movedTo: null,
    eventId: null,
  })
}

export async function toggleTodo(t: Todo) {
  const done = t.status !== 'done'
  await repos.todos.update(t.id, { status: done ? 'done' : 'open', doneAt: done ? nowIso() : null })
}

export async function renameTodo(t: Todo, title: string) {
  if (title.trim() && title.trim() !== t.title)
    await repos.todos.update(t.id, { title: title.trim() })
}

export async function deleteTodo(t: Todo) {
  if (t.recurrenceId) {
    const r = await db.todoRecurrences.get(t.recurrenceId)
    if (r && !r.skipDays.includes(t.day)) {
      await repos.todoRecurrences.update(r.id, { skipDays: [...r.skipDays, t.day] })
    }
  }
  await repos.todos.remove(t.id)
}

export async function reorderTodos(ids: ID[]) {
  await db.transaction('rw', db.todos, async () => {
    for (const [order, id] of ids.entries()) await repos.todos.update(id, { order })
  })
}

/** Giorno di destinazione di "Sposta": il giorno dopo, ma mai prima di oggi. */
export const moveTarget = (day: DayKey, today: DayKey) => {
  const next = addDaysKey(day, 1)
  return next < today ? today : next
}

/** Sposta: crea una copia nel giorno di destinazione, l'originale resta "spostata". */
export async function moveTodo(t: Todo, target: DayKey) {
  if (t.status === 'done') return
  await db.transaction('rw', db.todos, async () => {
    const last = await db.todos
      .where('[day+order]')
      .between([target, -Infinity], [target, Infinity])
      .last()
    // le ricorrenti hanno già la loro istanza nel giorno successivo: non duplicarle
    const dup = t.recurrenceId
      ? await db.todos
          .where('day')
          .equals(target)
          .filter((x) => x.recurrenceId === t.recurrenceId)
          .first()
      : undefined
    if (!dup) {
      await repos.todos.add({
        day: target,
        title: t.title,
        status: 'open',
        doneAt: null,
        order: (last?.order ?? -1) + 1,
        recurrenceId: null,
        movedTo: null,
        eventId: null,
      })
    }
    await repos.todos.update(t.id, { status: 'moved', movedTo: target })
  })
}

// ---------- Storico ----------

export interface DayCompletion {
  day: DayKey
  total: number
  done: number
}

/** Completamento per giorno (solo giorni con almeno una to-do). Le "spostate" non contano. */
export function completionByDay(todos: Pick<Todo, 'day' | 'status'>[]): Map<DayKey, DayCompletion> {
  const map = new Map<DayKey, DayCompletion>()
  for (const t of todos) {
    if (t.status === 'moved') continue
    const c = map.get(t.day) ?? { day: t.day, total: 0, done: 0 }
    c.total++
    if (t.status === 'done') c.done++
    map.set(t.day, c)
  }
  return map
}

/**
 * Streak di giorni consecutivi al 100%. Oggi conta solo se già completo;
 * un giorno senza to-do interrompe la serie.
 */
export function completionStreak(map: Map<DayKey, DayCompletion>, today: DayKey) {
  const full = (d: DayKey) => {
    const c = map.get(d)
    return !!c && c.total > 0 && c.done === c.total
  }
  let d = full(today) ? today : addDaysKey(today, -1)
  let n = 0
  while (full(d)) {
    n++
    d = addDaysKey(d, -1)
  }
  return n
}

/** % dei giorni passati (con to-do) chiusi al 100%, negli ultimi `days` giorni (oggi escluso). */
export function completionRate(map: Map<DayKey, DayCompletion>, today: DayKey, days = 30) {
  const from = addDaysKey(today, -days)
  const list = [...map.values()].filter((c) => c.day >= from && c.day < today)
  if (!list.length) return null
  return list.filter((c) => c.done === c.total).length / list.length
}

export function useTodoHistory() {
  return useLive(() => db.todos.toArray(), [], [] as Todo[])
}

export function describeWeekdays(w: Weekday[] | null) {
  if (!w || w.length === 7) return 'Ogni giorno'
  if (w.length === 5 && [1, 2, 3, 4, 5].every((d) => w.includes(d as Weekday))) return 'Lun–ven'
  return [...w]
    .sort()
    .map((d) => WEEKDAY_SHORT[d])
    .join(', ')
}
