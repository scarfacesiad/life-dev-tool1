import { addDays, addMinutes, differenceInCalendarDays, startOfDay } from 'date-fns'
import { db } from '@/db/db'
import { useLive } from '@/db/hooks'
import { repos } from '@/db/repo'
import type { CalendarCategory, CalendarEvent, DayKey, ID, Todo } from '@/db/types'
import { parseDay } from '@/lib/dates'
import { timeToMinutes } from '@/lib/time'
import {
  formatRule,
  NO_REPEAT,
  parseRule,
  type Repeat,
  repeatFromRule,
  ruleFor,
  sameRepeat,
  shiftRule,
} from './recurrence'

export function useCalendarCategories() {
  return useLive(
    () => db.calendarCategories.orderBy('order').toArray(),
    [],
    [] as CalendarCategory[],
  )
}

/** Eventi che toccano [from, to) (ISO). Le serie ricorrenti si caricano sempre e si espandono dopo. */
export function useEventsInRange(fromIso: string, toIso: string) {
  return useLive(
    async () => {
      const list = await db.events.where('start').below(toIso).toArray()
      return list.filter((e) => e.rrule || e.end > fromIso)
    },
    [fromIso, toIso],
    [] as CalendarEvent[],
  )
}

/** To-do collegate agli eventi (per mostrarle spuntate nel calendario). */
export function useLinkedTodos(todoIds: ID[]) {
  const key = [...new Set(todoIds)].sort().join(',')
  return useLive(
    async () => (key ? await db.todos.bulkGet(key.split(',')) : []),
    [key],
    [] as (Todo | undefined)[],
  )
}

export const setCategoryVisible = (c: CalendarCategory, visible: boolean) =>
  repos.calendarCategories.update(c.id, { visible })

export interface EventInput {
  title: string
  allDay: boolean
  /** Giorno di inizio. */
  day: DayKey
  /** Solo "tutto il giorno": ultimo giorno incluso. */
  endDay: DayKey
  startTime: string
  endTime: string
  categoryId: ID | null
  description: string
  repeat: Repeat
}

/** Istante locale per giorno + "HH:mm" (data di calendario reale, non il giorno logico). */
export function atTime(day: DayKey, time: string) {
  const d = parseDay(day)
  const m = timeToMinutes(time)
  d.setHours(Math.floor(m / 60), m % 60, 0, 0)
  return d
}

/**
 * Inizio/fine ISO dall'input del form. Con orario: se la fine non è dopo l'inizio, l'evento
 * finisce il giorno dopo (es. 23:00–07:00). Tutto il giorno: fine = mezzanotte dopo l'ultimo giorno.
 */
export function eventTimes(
  input: Pick<EventInput, 'allDay' | 'day' | 'endDay' | 'startTime' | 'endTime'>,
) {
  if (input.allDay) {
    const last = input.endDay < input.day ? input.day : input.endDay
    return {
      start: parseDay(input.day).toISOString(),
      end: addDays(parseDay(last), 1).toISOString(),
    }
  }
  const start = atTime(input.day, input.startTime)
  let end = atTime(input.day, input.endTime)
  if (end <= start) end = addDays(end, 1)
  return { start: start.toISOString(), end: end.toISOString() }
}

/** Nuovi valori di un evento (dal form o da un trascinamento). */
export interface EventPatch {
  title: string
  allDay: boolean
  start: string
  end: string
  categoryId: ID | null
  description: string
  repeat: Repeat
}

export const patchFromInput = (input: EventInput): EventPatch => ({
  title: input.title,
  allDay: input.allDay,
  ...eventTimes(input),
  categoryId: input.categoryId,
  description: input.description,
  repeat: input.repeat,
})

const fieldsOf = (p: EventPatch) => ({
  title: p.title.trim() || '(Senza titolo)',
  allDay: p.allDay,
  start: p.start,
  end: p.end,
  categoryId: p.categoryId,
  description: p.description.trim(),
})

type NewEvent = Omit<CalendarEvent, 'id' | 'createdAt' | 'updatedAt'>

const blank = (): Pick<
  NewEvent,
  'rrule' | 'exdates' | 'seriesId' | 'originalStart' | 'todoId' | 'workoutSessionId'
> => ({
  rrule: null,
  exdates: [],
  seriesId: null,
  originalStart: null,
  todoId: null,
  workoutSessionId: null,
})

/** Nuovo evento (eventualmente ricorrente). */
export function createEvent(p: EventPatch, extra: Partial<NewEvent> = {}) {
  return repos.events.add({
    ...blank(),
    ...fieldsOf(p),
    rrule: ruleFor(p.repeat, new Date(p.start)),
    ...extra,
  })
}

export const saveEvent = (input: EventInput) => createEvent(patchFromInput(input))

// ---------- Ricorrenze: "solo questo / questo e successivi / tutti" ----------

export type Scope = 'this' | 'following' | 'all'

/** L'occorrenza su cui si agisce: l'evento (serie, eccezione o singolo) e l'inizio mostrato. */
export interface Target {
  event: CalendarEvent
  start: Date
}

export type Undo = () => Promise<void>

/** Serie + eccezioni (per l'Annulla). */
async function family(e: CalendarEvent): Promise<CalendarEvent[]> {
  const rootId = e.seriesId ?? e.id
  const root = await db.events.get(rootId)
  const ex = await db.events.where('seriesId').equals(rootId).toArray()
  return root ? [root, ...ex] : ex.length ? ex : [e]
}

/** Annulla: rimette i record com'erano e toglie quelli creati. */
function undoTo(before: CalendarEvent[], created: ID[]): Undo {
  return async () => {
    await db.transaction('rw', db.events, db.tombstones, async () => {
      if (created.length) await db.events.bulkDelete(created)
      await db.events.bulkPut(before)
      await db.tombstones.bulkDelete(before.map((e) => e.id))
    })
  }
}

/** Ripetizione della serie di un evento (anche se è un'eccezione). */
export async function repeatOf(e: CalendarEvent): Promise<Repeat> {
  if (e.rrule) return repeatFromRule(parseRule(e.rrule))
  if (e.seriesId) {
    const s = await db.events.get(e.seriesId)
    if (s?.rrule) return repeatFromRule(parseRule(s.rrule))
  }
  return NO_REPEAT
}

/** Stesso orario del giorno di `time`, nel giorno di `day` spostato di `dayDelta`. */
function withTimeOf(day: Date, dayDelta: number, time: Date) {
  const d = addDays(startOfDay(day), dayDelta)
  return addMinutes(d, time.getHours() * 60 + time.getMinutes())
}

/** Fine per un nuovo inizio mantenendo la durata del patch (in giorni se "tutto il giorno"). */
function endFor(p: EventPatch, start: Date) {
  const s = new Date(p.start)
  const e = new Date(p.end)
  return p.allDay
    ? addDays(start, differenceInCalendarDays(e, s))
    : new Date(start.getTime() + (e.getTime() - s.getTime()))
}

/** Un secondo prima (per chiudere una serie con UNTIL). */
const justBefore = (d: Date) => new Date(d.getTime() - 1000).toISOString()

/** Applica una modifica all'occorrenza; restituisce la funzione per annullarla. */
export async function applyEdit(t: Target, p: EventPatch, scope: Scope): Promise<Undo> {
  const before = await family(t.event)
  const created: ID[] = []
  await db.transaction('rw', db.events, db.tombstones, async () => {
    await editInTx(t, p, scope, created)
  })
  return undoTo(before, created)
}

async function editInTx(t: Target, p: EventPatch, scope: Scope, created: ID[]): Promise<void> {
  const e = t.event

  // eccezione di una serie
  if (e.seriesId) {
    if (scope === 'this') {
      await repos.events.update(e.id, fieldsOf(p))
      return
    }
    const series = await db.events.get(e.seriesId)
    if (!series?.rrule || !e.originalStart) {
      await repos.events.update(e.id, fieldsOf(p))
      return
    }
    // stessa modifica riportata sull'occorrenza originale della serie
    const delta = new Date(p.start).getTime() - new Date(e.start).getTime()
    const orig = new Date(e.originalStart)
    const start = new Date(orig.getTime() + delta)
    return editInTx(
      { event: series, start: orig },
      { ...p, start: start.toISOString(), end: endFor(p, start).toISOString() },
      scope,
      created,
    )
  }

  // evento singolo
  if (!e.rrule) {
    await repos.events.update(e.id, {
      ...fieldsOf(p),
      rrule: ruleFor(p.repeat, new Date(p.start)),
      exdates: [],
    })
    return
  }

  const occ = t.start
  const occIso = occ.toISOString()
  const exceptions = await db.events.where('seriesId').equals(e.id).toArray()
  const unchanged = sameRepeat(repeatFromRule(parseRule(e.rrule)), p.repeat, occ)
  const newStart = new Date(p.start)

  if (scope === 'this') {
    const ex = await createEvent(
      { ...p, repeat: NO_REPEAT },
      { seriesId: e.id, originalStart: occIso, todoId: e.todoId },
    )
    created.push(ex.id)
    await repos.events.update(e.id, { exdates: [...new Set([...e.exdates, occIso])] })
    return
  }

  const first = new Date(e.start)
  if (scope === 'following' && occ > first) {
    // la vecchia serie finisce prima di questa occorrenza, da qui parte una serie nuova
    const old = parseRule(e.rrule)!
    const later = exceptions.filter((x) => x.originalStart && x.originalStart >= occIso)
    if (later.length) await repos.events.remove(later.map((x) => x.id))
    const ms = newStart.getTime() - occ.getTime()
    const keptEx = later.map((x) => x.originalStart)
    await repos.events.update(e.id, {
      rrule: formatRule({ ...old, until: justBefore(occ) }),
      exdates: e.exdates.filter((x) => x < occIso),
    })
    const rrule =
      p.repeat.freq === 'NONE'
        ? null
        : unchanged
          ? shiftRule(e.rrule, occ, newStart)
          : ruleFor(p.repeat, newStart)
    const next = await repos.events.add({
      ...blank(),
      ...fieldsOf(p),
      rrule,
      exdates: rrule
        ? e.exdates
            .filter((x) => x >= occIso && !keptEx.includes(x))
            .map((x) => new Date(new Date(x).getTime() + ms).toISOString())
        : [],
      todoId: e.todoId,
    })
    created.push(next.id)
    return
  }

  // tutti: la serie si sposta della stessa quantità dell'occorrenza
  const dayDelta = differenceInCalendarDays(newStart, occ)
  const start = p.allDay
    ? addDays(startOfDay(first), dayDelta)
    : withTimeOf(first, dayDelta, newStart)
  const ms = start.getTime() - first.getTime()
  const exStarts = new Set(exceptions.map((x) => x.originalStart))
  if (exceptions.length) await repos.events.remove(exceptions.map((x) => x.id))
  const rrule =
    p.repeat.freq === 'NONE'
      ? null
      : unchanged
        ? shiftRule(e.rrule, first, start)
        : ruleFor(p.repeat, start)
  await repos.events.update(e.id, {
    ...fieldsOf(p),
    start: start.toISOString(),
    end: endFor(p, start).toISOString(),
    rrule,
    exdates:
      rrule && unchanged
        ? e.exdates
            .filter((x) => !exStarts.has(x))
            .map((x) => new Date(new Date(x).getTime() + ms).toISOString())
        : [],
  })
}

/** Elimina l'occorrenza (o la serie); restituisce la funzione per annullare. */
export async function deleteOccurrence(t: Target, scope: Scope): Promise<Undo> {
  const before = await family(t.event)
  await db.transaction('rw', db.events, db.tombstones, async () => {
    await deleteInTx(t, scope)
  })
  return undoTo(before, [])
}

async function deleteInTx(t: Target, scope: Scope): Promise<void> {
  const e = t.event
  if (e.seriesId) {
    // l'inizio originale è già tra le esclusioni della serie: basta togliere l'eccezione
    await repos.events.remove(e.id)
    if (scope === 'this' || !e.originalStart) return
    const series = await db.events.get(e.seriesId)
    if (series) await deleteInTx({ event: series, start: new Date(e.originalStart) }, scope)
    return
  }
  if (!e.rrule || scope === 'all' || (scope === 'following' && t.start <= new Date(e.start))) {
    const ex = await db.events.where('seriesId').equals(e.id).primaryKeys()
    await repos.events.remove([e.id, ...ex])
    return
  }
  const occIso = t.start.toISOString()
  if (scope === 'this') {
    await repos.events.update(e.id, { exdates: [...new Set([...e.exdates, occIso])] })
    return
  }
  const later = await db.events
    .where('seriesId')
    .equals(e.id)
    .filter((x) => !!x.originalStart && x.originalStart >= occIso)
    .primaryKeys()
  if (later.length) await repos.events.remove(later)
  await repos.events.update(e.id, {
    rrule: formatRule({ ...parseRule(e.rrule)!, until: justBefore(t.start) }),
    exdates: e.exdates.filter((x) => x < occIso),
  })
}

/** Elimina un evento non ricorrente (con Annulla). */
export const deleteEvent = (e: CalendarEvent) =>
  deleteOccurrence({ event: e, start: new Date(e.start) }, 'all')

/** Sposta/ridimensiona un'occorrenza (trascinamento). */
export async function moveOccurrence(t: Target, start: Date, end: Date, scope: Scope) {
  const e = t.event
  return applyEdit(
    t,
    {
      title: e.title,
      allDay: e.allDay,
      start: start.toISOString(),
      end: end.toISOString(),
      categoryId: e.categoryId,
      description: e.description,
      repeat: await repeatOf(e),
    },
    scope,
  )
}

// ---------- To-do → blocco nel calendario ----------

/** Crea un blocco per la to-do e la collega. */
export async function scheduleTodo(
  todo: Pick<Todo, 'id' | 'title'>,
  start: Date,
  minutes: number,
  categoryId: ID | null,
) {
  return db.transaction('rw', db.events, db.todos, async () => {
    const ev = await createEvent(
      {
        title: todo.title,
        allDay: false,
        start: start.toISOString(),
        end: addMinutes(start, minutes).toISOString(),
        categoryId,
        description: '',
        repeat: NO_REPEAT,
      },
      { todoId: todo.id },
    )
    await repos.todos.update(todo.id, { eventId: ev.id })
    return ev
  })
}

/** Toglie il blocco dal calendario (la to-do resta). */
export async function unscheduleTodo(todo: Pick<Todo, 'id' | 'eventId'>) {
  await db.transaction('rw', db.events, db.todos, db.tombstones, async () => {
    if (todo.eventId) await repos.events.remove(todo.eventId)
    await repos.todos.update(todo.id, { eventId: null })
  })
}
