import { describe, expect, it } from 'vitest'
import type { CalendarEvent, Checkin, CheckinQuestion, Goal } from '@/db/types'
import type { Occurrence } from '@/features/calendario/layout'
import {
  greeting,
  greetingTitle,
  todoHeadline,
  moodAverage,
  moodQuestion,
  moodWeek,
  todayAgenda,
  urgentGoals,
} from './stats'

describe('saluto', () => {
  it('cambia con l’ora', () => {
    expect(greeting(4)).toBe('Buonasera')
    expect(greeting(5)).toBe('Buongiorno')
    expect(greeting(12)).toBe('Buongiorno')
    expect(greeting(13)).toBe('Buon pomeriggio')
    expect(greeting(17)).toBe('Buon pomeriggio')
    expect(greeting(18)).toBe('Buonasera')
    expect(greeting(23)).toBe('Buonasera')
  })
  it('nome facoltativo', () => {
    expect(greetingTitle(9, '')).toBe('Buongiorno!')
    expect(greetingTitle(9, '  ')).toBe('Buongiorno!')
    expect(greetingTitle(20, 'Hamza ')).toBe('Buonasera, Hamza!')
  })
})

describe('titolo delle to-do', () => {
  it('casi e articolo', () => {
    expect(todoHeadline(0, 0)).toBe('Nessuna to-do per oggi')
    expect(todoHeadline(0, 1)).toBe('Hai 1 to-do da fare oggi')
    expect(todoHeadline(0, 4)).toBe('Hai 4 to-do da fare oggi')
    expect(todoHeadline(1, 2)).toBe('Hai fatto il 50% delle to-do di oggi')
    expect(todoHeadline(4, 5)).toBe("Hai fatto l'80% delle to-do di oggi")
    expect(todoHeadline(1, 12)).toBe("Hai fatto l'8% delle to-do di oggi")
    expect(todoHeadline(3, 3)).toBe('Tutte le to-do fatte! 🎉')
  })
})

let n = 0
const goal = (p: Partial<Goal> = {}): Goal =>
  ({
    id: `g${++n}`,
    createdAt: '2026-01-01T00:00:00Z',
    title: `g${n}`,
    horizon: 'short',
    dueDate: null,
    status: 'active',
    order: n,
    ...p,
  }) as Goal

describe('obiettivi urgenti', () => {
  it('solo breve termine attivi, scadenza più vicina prima, massimo 3', () => {
    const late = goal({ dueDate: '2026-12-01' })
    const soon = goal({ dueDate: '2026-12-12' })
    const later = goal({ dueDate: '2027-01-10' })
    const noDue = goal()
    const medium = goal({ horizon: 'medium', dueDate: '2026-12-11' })
    const done = goal({ status: 'completed', dueDate: '2026-12-11' })
    const ids = urgentGoals([noDue, later, medium, done, soon, late]).map((g) => g.id)
    expect(ids).toEqual([late.id, soon.id, later.id])
    expect(urgentGoals([noDue, medium])).toEqual([noDue])
  })
})

const q = (id: string, type: CheckinQuestion['type'], builtinKey: string | null = null) =>
  ({ id, type, builtinKey }) as CheckinQuestion
const c = (day: string, value: number, done = true): Checkin =>
  ({
    id: day,
    day,
    answers: { mood: { value } },
    completedAt: done ? day : null,
  }) as unknown as Checkin

describe('umore degli ultimi 7 giorni', () => {
  it('sceglie la domanda "giornata" o la prima numerica', () => {
    const text = q('t', 'text')
    const energy = q('e', 'scale5', 'energia')
    const day = q('d', 'scale5', 'giornata')
    expect(moodQuestion([text, energy, day])).toBe(day)
    expect(moodQuestion([text, energy])).toBe(energy)
    expect(moodQuestion([text])).toBeUndefined()
  })
  it('7 giorni fino a oggi, punteggio 1–10, solo check-in completati', () => {
    const mood = q('mood', 'scale5', 'giornata')
    const week = moodWeek(
      [c('2026-12-10', 5), c('2026-12-08', 1), c('2026-12-07', 3, false), c('2026-12-01', 5)],
      mood,
      '2026-12-10',
    )
    expect(week.map((d) => d.day)).toEqual([
      '2026-12-04',
      '2026-12-05',
      '2026-12-06',
      '2026-12-07',
      '2026-12-08',
      '2026-12-09',
      '2026-12-10',
    ])
    expect(week.map((d) => d.score)).toEqual([null, null, null, null, 1, null, 10])
    expect(moodAverage(week)).toBe(5.5)
    expect(moodAverage(moodWeek([], mood, '2026-12-10'))).toBeNull()
  })
})

const occ = (start: string, end: string, allDay = false): Occurrence => ({
  key: start,
  event: { id: start, allDay } as CalendarEvent,
  start: new Date(start),
  end: new Date(end),
})

describe('eventi di oggi', () => {
  it('divide tutto il giorno / passati / in corso / prossimi', () => {
    const now = new Date('2026-12-10T12:00:00')
    const a = todayAgenda(
      [
        occ('2026-12-10T00:00:00', '2026-12-11T00:00:00', true),
        occ('2026-12-09T23:00:00', '2026-12-10T01:00:00'),
        occ('2026-12-10T11:30:00', '2026-12-10T12:30:00'),
        occ('2026-12-10T18:00:00', '2026-12-10T19:00:00'),
        occ('2026-12-11T09:00:00', '2026-12-11T10:00:00'),
        occ('2026-12-09T00:00:00', '2026-12-10T00:00:00', true),
      ],
      '2026-12-10',
      now,
    )
    expect(a.allDay).toHaveLength(1)
    expect(a.timed.map((t) => t.state)).toEqual(['past', 'now', 'next'])
  })
})
