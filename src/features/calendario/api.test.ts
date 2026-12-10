import { describe, expect, it } from 'vitest'
import { db } from '@/db/db'
import { eventTimes, saveEvent } from './api'

const base = { day: '2026-12-10', endDay: '2026-12-10', startTime: '09:00', endTime: '10:30' }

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
    })
    expect(e.title).toBe('(Senza titolo)')
    await saveEvent(
      { ...base, allDay: false, title: 'Studio', categoryId: null, description: 'x' },
      e,
    )
    expect((await db.events.get(e.id))?.title).toBe('Studio')
  })
})
