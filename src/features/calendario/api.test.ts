import { describe, expect, it } from 'vitest'
import { db } from '@/db/db'
import type { CalendarEvent } from '@/db/types'
import { formatTime, toDayKey } from '@/lib/dates'
import {
  applyEdit,
  createEvent,
  deleteOccurrence,
  type EventPatch,
  eventTimes,
  moveOccurrence,
  saveEvent,
  scheduleTodo,
  unscheduleTodo,
} from './api'
import { occurrencesInRange } from './layout'
import { NO_REPEAT, type Repeat } from './recurrence'

const base = { day: '2026-12-10', endDay: '2026-12-10', startTime: '09:00', endTime: '10:30' }
const iso = (s: string) => new Date(s).toISOString()
const weekly: Repeat = { ...NO_REPEAT, freq: 'WEEKLY', byDay: [4] }

describe('orari evento', () => {
  it('evento normale', () => {
    const t = eventTimes({ ...base, allDay: false })
    expect(new Date(t.start).getHours()).toBe(9)
    expect((new Date(t.end).getTime() - new Date(t.start).getTime()) / 60000).toBe(90)
  })
  it('fine prima dell’inizio → giorno dopo', () => {
    const t = eventTimes({ ...base, allDay: false, startTime: '23:00', endTime: '07:00' })
    expect((new Date(t.end).getTime() - new Date(t.start).getTime()) / 3600000).toBe(8)
  })
  it('tutto il giorno, più giorni', () => {
    const t = eventTimes({ ...base, allDay: true, endDay: '2026-12-12' })
    expect(new Date(t.start).getDate()).toBe(10)
    expect(new Date(t.end).getDate()).toBe(13)
  })
})

describe('salvataggio', () => {
  it('crea e modifica', async () => {
    const e = await saveEvent({
      ...base,
      allDay: false,
      title: '  ',
      categoryId: null,
      description: '',
      repeat: NO_REPEAT,
    })
    expect(e.title).toBe('(Senza titolo)')
    await applyEdit(
      { event: e, start: new Date(e.start) },
      { ...patch('2026-12-10T09:00', '2026-12-10T10:30'), title: 'Studio' },
      'all',
    )
    expect((await db.events.get(e.id))?.title).toBe('Studio')
  })
})

// ---------- serie ----------

function patch(start: string, end: string, repeat: Repeat = NO_REPEAT): EventPatch {
  return {
    title: 'Palestra',
    allDay: false,
    start: iso(start),
    end: iso(end),
    categoryId: null,
    description: '',
    repeat,
  }
}

/** Giovedì 18:00–19:00 dal 3 dicembre. */
const newSeries = () =>
  createEvent(patch('2026-12-03T18:00', '2026-12-03T19:00', weekly)) as Promise<CalendarEvent>

async function shown(from = '2026-11-30T00:00', to = '2027-01-04T00:00') {
  const all = await db.events.toArray()
  return occurrencesInRange(all, iso(from), iso(to)).map(
    (o) => `${toDayKey(o.start)} ${formatTime(o.start)} ${o.event.title}`,
  )
}

describe('ricorrenze: solo questo / successivi / tutti', () => {
  it('solo questo: eccezione spostata, il resto invariato; Annulla ripristina', async () => {
    await db.events.clear()
    const s = await newSeries()
    const undo = await moveOccurrence(
      { event: s, start: new Date('2026-12-10T18:00') },
      new Date('2026-12-11T07:00'),
      new Date('2026-12-11T08:00'),
      'this',
    )
    expect(await shown()).toEqual([
      '2026-12-03 18:00 Palestra',
      '2026-12-11 07:00 Palestra',
      '2026-12-17 18:00 Palestra',
      '2026-12-24 18:00 Palestra',
      '2026-12-31 18:00 Palestra',
    ])
    await undo()
    expect((await shown())[1]).toBe('2026-12-10 18:00 Palestra')
    expect(await db.events.count()).toBe(1)
  })

  it('questo e successivi: nuova serie da quella data', async () => {
    await db.events.clear()
    const s = await newSeries()
    await applyEdit(
      { event: s, start: new Date('2026-12-17T18:00') },
      { ...patch('2026-12-17T19:00', '2026-12-17T20:00', weekly), title: 'Corsa' },
      'following',
    )
    expect(await shown()).toEqual([
      '2026-12-03 18:00 Palestra',
      '2026-12-10 18:00 Palestra',
      '2026-12-17 19:00 Corsa',
      '2026-12-24 19:00 Corsa',
      '2026-12-31 19:00 Corsa',
    ])
  })

  it('tutti: trascinare un giovedì al venerdì sposta tutta la serie', async () => {
    await db.events.clear()
    const s = await newSeries()
    await moveOccurrence(
      { event: s, start: new Date('2026-12-17T18:00') },
      new Date('2026-12-18T17:00'),
      new Date('2026-12-18T18:30'),
      'all',
    )
    const list = await shown()
    expect(list[0]).toBe('2026-12-04 17:00 Palestra')
    expect(list).toHaveLength(5)
    const e = (await db.events.toArray())[0]
    expect(e.rrule).toBe('FREQ=WEEKLY;BYDAY=FR')
    expect(formatTime(e.end)).toBe('18:30')
  })

  it('modificare un’eccezione con "tutti" la riassorbe nella serie', async () => {
    await db.events.clear()
    const s = await newSeries()
    await moveOccurrence(
      { event: s, start: new Date('2026-12-10T18:00') },
      new Date('2026-12-10T20:00'),
      new Date('2026-12-10T21:00'),
      'this',
    )
    const ex = (await db.events.toArray()).find((e) => e.seriesId)!
    await applyEdit(
      { event: ex, start: new Date(ex.start) },
      { ...patch(ex.start, ex.end, weekly), title: 'Pesi' },
      'all',
    )
    expect(await shown()).toEqual([
      '2026-12-03 18:00 Pesi',
      '2026-12-10 18:00 Pesi',
      '2026-12-17 18:00 Pesi',
      '2026-12-24 18:00 Pesi',
      '2026-12-31 18:00 Pesi',
    ])
  })

  it('eliminazioni', async () => {
    await db.events.clear()
    const s = await newSeries()
    await deleteOccurrence({ event: s, start: new Date('2026-12-10T18:00') }, 'this')
    expect(await shown()).toHaveLength(4)
    const s2 = (await db.events.get(s.id))!
    const undo = await deleteOccurrence(
      { event: s2, start: new Date('2026-12-24T18:00') },
      'following',
    )
    expect(await shown()).toEqual(['2026-12-03 18:00 Palestra', '2026-12-17 18:00 Palestra'])
    await undo()
    expect(await shown()).toHaveLength(4)
    await deleteOccurrence({ event: s2, start: new Date('2026-12-24T18:00') }, 'all')
    expect(await db.events.count()).toBe(0)
  })
})

describe('to-do → blocco', () => {
  it('pianifica e togli', async () => {
    const todo = await db.todos.add({
      id: 't1',
      day: '2026-12-10',
      title: 'Scrivere relazione',
      status: 'open',
      doneAt: null,
      order: 0,
      recurrenceId: null,
      movedTo: null,
      eventId: null,
      createdAt: '',
      updatedAt: '',
    })
    const ev = await scheduleTodo(
      { id: todo, title: 'Scrivere relazione' },
      new Date('2026-12-10T15:00'),
      90,
      null,
    )
    expect(ev.todoId).toBe('t1')
    expect(formatTime(ev.end)).toBe('16:30')
    const t = (await db.todos.get('t1'))!
    expect(t.eventId).toBe(ev.id)
    await unscheduleTodo(t)
    expect(await db.events.get(ev.id)).toBeUndefined()
    expect((await db.todos.get('t1'))?.eventId).toBeNull()
  })
})
