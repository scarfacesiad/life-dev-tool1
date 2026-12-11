import { describe, expect, it } from 'vitest'
import type { Exercise, SessionSet, WorkoutDay, WorkoutSession } from '@/db/types'
import {
  buildSessionSets,
  formatClock,
  formatReps,
  formatRest,
  groupSets,
  lastNote,
  lastPerformance,
  loadProgression,
  loggedExercises,
  nameKey,
  newRecords,
  personalRecord,
  plannedPerWeek,
  restRemaining,
  sessionSummary,
  weekStreak,
  workoutDayFor,
  workoutsPerWeek,
} from './stats'

const base = { createdAt: '', updatedAt: '' }

const day = (id: string, order: number, weekdays: WorkoutDay['weekdays']): WorkoutDay => ({
  ...base,
  id,
  planId: 'p',
  name: id,
  weekdays,
  order,
})

const ex = (id: string, name: string, over: Partial<Exercise> = {}): Exercise => ({
  ...base,
  id,
  dayId: 'A',
  name,
  sets: 3,
  repsMin: 8,
  repsMax: 10,
  weightKg: 40,
  restSec: 90,
  notes: '',
  order: 0,
  ...over,
})

const set = (
  exerciseId: string,
  name: string,
  i: number,
  kg: number | null,
  reps: number | null,
  done = true,
): SessionSet => ({
  exerciseId,
  exerciseName: name,
  setIndex: i,
  weightKg: kg,
  reps,
  done,
})

const session = (id: string, d: string, sets: SessionSet[], ended = true): WorkoutSession => ({
  ...base,
  id,
  day: d,
  planId: 'p',
  dayId: 'A',
  name: 'Push',
  startedAt: `${d}T17:00:00.000Z`,
  endedAt: ended ? `${d}T18:05:00.000Z` : null,
  sets,
  eventId: null,
})

describe('scheda', () => {
  it('trova il giorno della scheda per il giorno della settimana', () => {
    const days = [day('B', 1, [2, 4]), day('A', 0, [1, 4])]
    expect(workoutDayFor(days, 1)?.id).toBe('A')
    expect(workoutDayFor(days, 4)?.id).toBe('A') // a parità vince l'ordine
    expect(workoutDayFor(days, 2)?.id).toBe('B')
    expect(workoutDayFor(days, 7)).toBeNull()
    expect(plannedPerWeek(days)).toBe(3)
  })

  it('formatta ripetizioni, recupero e timer', () => {
    expect(formatReps(8, 10)).toBe('8–10')
    expect(formatReps(5, 5)).toBe('5')
    expect(formatRest(45)).toBe('45 s')
    expect(formatRest(120)).toBe('2 min')
    expect(formatRest(90)).toBe('1:30 min')
    expect(formatClock(65.2)).toBe('1:06')
    expect(formatClock(-3)).toBe('0:00')
    expect(nameKey('  Panca   Piana ')).toBe('panca piana')
  })
})

describe('precompilazione', () => {
  const panca = ex('e1', 'Panca piana')

  it('senza storico usa i valori della scheda', () => {
    const sets = buildSessionSets([panca], [])
    expect(sets).toHaveLength(3)
    expect(sets[0]).toMatchObject({ weightKg: 40, reps: 8, done: false, restSec: 90, repsMax: 10 })
  })

  it("usa kg e ripetizioni dell'ultima sessione, serie per serie", () => {
    const old = session('s1', '2026-12-01', [set('e1', 'Panca piana', 0, 50, 10)])
    const last = session('s2', '2026-12-04', [
      set('e1', 'Panca piana', 0, 60, 8),
      set('e1', 'Panca piana', 1, 60, 7),
      set('e1', 'Panca piana', 2, 55, 9, false), // non fatta: non conta
    ])
    const sets = buildSessionSets([panca], [old, last])
    expect(sets.map((s) => [s.weightKg, s.reps])).toEqual([
      [60, 8],
      [60, 7],
      [60, 7], // oltre le serie fatte ripete l'ultima
    ])
  })

  it("riconosce l'esercizio per nome se la scheda è cambiata", () => {
    const prev = session('s1', '2026-12-01', [set('vecchio-id', 'panca  PIANA', 0, 70, 6)])
    expect(lastPerformance([prev], panca)?.[0].weightKg).toBe(70)
    expect(lastPerformance([prev], panca, 's1')).toBeNull()
  })

  it('raggruppa le serie per esercizio mantenendo gli indici', () => {
    const sets = buildSessionSets([panca, ex('e2', 'Croci', { sets: 2, order: 1 })], [])
    const groups = groupSets(sets)
    expect(groups.map((g) => [g.name, g.sets.length])).toEqual([
      ['Panca piana', 3],
      ['Croci', 2],
    ])
    expect(groups[1].sets[0].i).toBe(3)
  })
})

describe('progressione e record', () => {
  const s1 = session('s1', '2026-12-01', [
    set('e1', 'Panca', 0, 60, 8),
    set('e1', 'Panca', 1, 62.5, 5),
  ])
  const s2 = session('s2', '2026-12-04', [
    set('e1', 'Panca', 0, 62.5, 7),
    set('e1', 'Panca', 1, 50, 12),
  ])
  const s3 = session('s3', '2026-12-08', [
    set('x', 'panca', 0, 65, 4),
    set('e1', 'Panca', 1, 70, 2, false),
  ])
  const open = session('s4', '2026-12-09', [set('e1', 'Panca', 0, 100, 1)], false)

  it('prende il carico massimo per sessione completata', () => {
    const pts = loadProgression([s3, s1, s2, open], 'panca')
    expect(pts.map((p) => [p.day, p.kg, p.reps])).toEqual([
      ['2026-12-01', 62.5, 5],
      ['2026-12-04', 62.5, 7],
      ['2026-12-08', 65, 4],
    ])
    expect(personalRecord(pts)?.kg).toBe(65)
    expect(personalRecord(pts.slice(0, 2))?.day).toBe('2026-12-04') // a parità di kg, più ripetizioni
    expect(personalRecord([])).toBeNull()
  })

  it('trova i nuovi record della sessione', () => {
    expect(newRecords(s3, [s1, s2])).toEqual([{ name: 'panca', kg: 65, previous: 62.5 }])
    expect(newRecords(s1, [])).toEqual([]) // la prima volta non è un record
    expect(newRecords(s2, [s1])).toEqual([]) // stesso carico
  })

  it('elenca gli esercizi con carichi registrati', () => {
    const list = loggedExercises([s1, s2, s3, open])
    expect(list).toHaveLength(1)
    expect(list[0]).toMatchObject({ key: 'panca', name: 'panca', sessions: 3 })
  })

  it('calcola il riepilogo della sessione', () => {
    const sum = sessionSummary(s1)
    expect(sum).toMatchObject({ setsDone: 2, setsTotal: 2, exercises: 1, minutes: 65 })
    expect(sum.volume).toBe(60 * 8 + 62.5 * 5)
    expect(sessionSummary(open).minutes).toBeNull()
  })
})

describe('frequenza', () => {
  const sessions = [
    session('a', '2026-11-23', []), // lun, settimana 23/11
    session('b', '2026-11-30', []), // settimana 30/11
    session('c', '2026-12-02', []),
    session('d', '2026-12-08', [], false), // non finita: non conta
  ]

  it('conta gli allenamenti per settimana', () => {
    expect(workoutsPerWeek(sessions, '2026-12-10', 3)).toEqual([
      { week: '2026-11-23', count: 1 },
      { week: '2026-11-30', count: 2 },
      { week: '2026-12-07', count: 0 },
    ])
  })

  it('conta le settimane consecutive con almeno un allenamento', () => {
    // questa settimana non ancora fatta: si parte dalla precedente
    expect(weekStreak(sessions, '2026-12-10')).toBe(2)
    expect(weekStreak([...sessions, session('e', '2026-12-09', [])], '2026-12-10')).toBe(3)
    expect(weekStreak(sessions, '2026-12-20')).toBe(0)
  })

  it('calcola il recupero rimanente', () => {
    const now = Date.parse('2026-12-10T10:00:00Z')
    expect(restRemaining('2026-12-10T10:01:30Z', now)).toBe(90)
    expect(restRemaining('2026-12-10T09:59:00Z', now)).toBe(0)
    expect(restRemaining(null, now)).toBe(0)
  })
})

describe('note dell’allenamento', () => {
  it('ripropone la nota più recente dello stesso esercizio (anche se l’esercizio è stato ricreato)', () => {
    const old = {
      ...session('s1', '2026-12-01', [set('e1', 'Panca piana', 0, 60, 8)]),
      notes: { e1: 'spalla rigida' },
    }
    const mid = {
      ...session('s2', '2026-12-04', [set('e1', 'Panca piana', 0, 62.5, 8)]),
      notes: { e1: '   ' }, // vuota: si salta
    }
    const other = {
      ...session('s3', '2026-12-06', [set('e2', 'Squat', 0, 100, 5)]),
      notes: { e2: 'ginocchia ok' },
    }
    const sessions = [old, mid, other]
    expect(lastNote(sessions, { id: 'e1', name: 'Panca piana' })).toEqual({
      text: 'spalla rigida',
      day: '2026-12-01',
    })
    // stesso nome, id nuovo (esercizio ricreato nella scheda)
    expect(lastNote(sessions, { id: 'nuovo', name: 'panca  piana' })?.text).toBe('spalla rigida')
    expect(lastNote(sessions, { id: 'e3', name: 'Stacco' })).toBeNull()
    expect(lastNote(sessions, { id: 'e1', name: 'Panca piana' }, 's1')).toBeNull()
  })
})
