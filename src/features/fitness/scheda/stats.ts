import type { DayKey, Exercise, SessionSet, Weekday, WorkoutDay, WorkoutSession } from '@/db/types'
import { addDaysKey, weekStartKey } from '@/lib/dates'
import { formatNumber } from '@/lib/numbers'

/** Nome normalizzato di un esercizio (minuscole, spazi singoli): lega le sessioni tra schede diverse. */
export const nameKey = (name: string) => name.trim().toLowerCase().replace(/\s+/g, ' ')

/** Giorno della scheda assegnato al giorno della settimana (il primo per ordine). */
export function workoutDayFor(days: WorkoutDay[], weekday: Weekday): WorkoutDay | null {
  return (
    [...days].sort((a, b) => a.order - b.order).find((d) => d.weekdays.includes(weekday)) ?? null
  )
}

/** Giorni della settimana con allenamento previsto (senza doppioni). */
export const plannedPerWeek = (days: WorkoutDay[]) => new Set(days.flatMap((d) => d.weekdays)).size

export const formatReps = (min: number, max: number) => (max > min ? `${min}–${max}` : `${min}`)

export function formatRest(sec: number) {
  if (sec < 60) return `${sec} s`
  if (sec % 60 === 0) return `${sec / 60} min`
  return `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')} min`
}

export const formatKg = (kg: number | null | undefined) =>
  kg == null ? '—' : `${formatNumber(kg, 2)} kg`

/** "1:05" (minuti:secondi) per il timer di recupero. */
export function formatClock(sec: number) {
  const s = Math.max(0, Math.ceil(sec))
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

/** "1 h 05 min" / "48 min" per la durata di una sessione. */
export function formatDuration(min: number) {
  const m = Math.max(0, Math.round(min))
  if (m < 60) return `${m} min`
  return `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')} min`
}

const sameExercise = (s: SessionSet, ex: Pick<Exercise, 'id' | 'name'>) =>
  s.exerciseId === ex.id || nameKey(s.exerciseName) === nameKey(ex.name)

const byStartDesc = (a: WorkoutSession, b: WorkoutSession) => b.startedAt.localeCompare(a.startedAt)

/**
 * Serie fatte nell'ultima sessione (precedente) che contiene l'esercizio, per indice di serie.
 * Si riconosce l'esercizio per id o, se la scheda è cambiata, per nome.
 */
export function lastPerformance(
  sessions: WorkoutSession[],
  ex: Pick<Exercise, 'id' | 'name'>,
  excludeId?: string,
): SessionSet[] | null {
  for (const s of [...sessions].sort(byStartDesc)) {
    if (s.id === excludeId) continue
    const sets = s.sets.filter((x) => x.done && sameExercise(x, ex))
    if (sets.length) return sets.sort((a, b) => a.setIndex - b.setIndex)
  }
  return null
}

/** Nota più recente scritta su questo esercizio in un allenamento precedente. */
export function lastNote(
  sessions: WorkoutSession[],
  ex: Pick<Exercise, 'id' | 'name'>,
  excludeId?: string,
): { text: string; day: string } | null {
  for (const s of [...sessions].sort(byStartDesc)) {
    if (s.id === excludeId || !s.notes) continue
    const ids = new Set(s.sets.filter((x) => sameExercise(x, ex)).map((x) => x.exerciseId))
    ids.add(ex.id)
    for (const id of ids) {
      const text = s.notes[id]?.trim()
      if (text) return { text, day: s.day }
    }
  }
  return null
}

/** Serie di una nuova sessione, precompilate con kg e ripetizioni dell'ultima volta. */
export function buildSessionSets(exercises: Exercise[], history: WorkoutSession[]): SessionSet[] {
  const out: SessionSet[] = []
  for (const ex of [...exercises].sort((a, b) => a.order - b.order)) {
    const last = lastPerformance(history, ex)
    for (let i = 0; i < Math.max(1, ex.sets); i++) {
      const prev = last ? (last[i] ?? last[last.length - 1]) : null
      out.push({
        exerciseId: ex.id,
        exerciseName: ex.name,
        setIndex: i,
        reps: prev?.reps ?? ex.repsMin,
        weightKg: prev ? prev.weightKg : ex.weightKg,
        done: false,
        doneAt: null,
        repsMin: ex.repsMin,
        repsMax: ex.repsMax,
        restSec: ex.restSec,
      })
    }
  }
  return out
}

export interface ExerciseGroup {
  exerciseId: string
  name: string
  sets: Array<SessionSet & { i: number }>
}

/** Serie raggruppate per esercizio, nell'ordine in cui compaiono (i = indice nell'array). */
export function groupSets(sets: SessionSet[]): ExerciseGroup[] {
  const groups: ExerciseGroup[] = []
  sets.forEach((s, i) => {
    let g = groups.find((x) => x.exerciseId === s.exerciseId)
    if (!g) {
      g = { exerciseId: s.exerciseId, name: s.exerciseName, sets: [] }
      groups.push(g)
    }
    g.sets.push({ ...s, i })
  })
  return groups
}

export const isFinished = (s: WorkoutSession) => s.endedAt != null

export function sessionSummary(s: WorkoutSession) {
  const done = s.sets.filter((x) => x.done)
  const volume = done.reduce((t, x) => t + (x.weightKg ?? 0) * (x.reps ?? 0), 0)
  const exercises = new Set(done.map((x) => x.exerciseId)).size
  const end = s.endedAt ? new Date(s.endedAt).getTime() : null
  const minutes = end == null ? null : (end - new Date(s.startedAt).getTime()) / 60000
  return { setsDone: done.length, setsTotal: s.sets.length, volume, exercises, minutes }
}

export interface LoadPoint {
  sessionId: string
  day: DayKey
  /** Carico massimo della sessione. */
  kg: number
  /** Ripetizioni fatte con il carico massimo (la serie migliore). */
  reps: number | null
}

/** Carico massimo per sessione completata di un esercizio (per nome), in ordine di data. */
export function loadProgression(sessions: WorkoutSession[], key: string): LoadPoint[] {
  const pts: LoadPoint[] = []
  for (const s of sessions.filter(isFinished)) {
    let best: SessionSet | null = null
    for (const x of s.sets) {
      if (!x.done || x.weightKg == null || nameKey(x.exerciseName) !== key) continue
      if (
        !best ||
        x.weightKg > best.weightKg! ||
        (x.weightKg === best.weightKg && (x.reps ?? 0) > (best.reps ?? 0))
      )
        best = x
    }
    if (best) pts.push({ sessionId: s.id, day: s.day, kg: best.weightKg!, reps: best.reps })
  }
  return pts.sort((a, b) => a.day.localeCompare(b.day))
}

/** Record personale: carico più alto (a parità, più ripetizioni; poi il primo raggiunto). */
export function personalRecord(points: LoadPoint[]): LoadPoint | null {
  let pr: LoadPoint | null = null
  for (const p of points) {
    if (!pr || p.kg > pr.kg || (p.kg === pr.kg && (p.reps ?? 0) > (pr.reps ?? 0))) pr = p
  }
  return pr
}

/** Esercizi con almeno un carico registrato: nome mostrato (l'ultimo usato) e numero di sessioni. */
export function loggedExercises(sessions: WorkoutSession[]) {
  const map = new Map<string, { key: string; name: string; sessions: number; last: string }>()
  for (const s of [...sessions]
    .filter(isFinished)
    .sort((a, b) => a.startedAt.localeCompare(b.startedAt))) {
    const seen = new Set<string>()
    for (const x of s.sets) {
      if (!x.done || x.weightKg == null) continue
      const key = nameKey(x.exerciseName)
      const cur = map.get(key) ?? { key, name: x.exerciseName, sessions: 0, last: s.startedAt }
      if (!seen.has(key)) cur.sessions++
      seen.add(key)
      cur.name = x.exerciseName
      cur.last = s.startedAt
      map.set(key, cur)
    }
  }
  return [...map.values()]
}

/** Nuovi record della sessione rispetto alle sessioni precedenti (serve uno storico). */
export function newRecords(session: WorkoutSession, others: WorkoutSession[]) {
  const before = others.filter(
    (o) => o.id !== session.id && isFinished(o) && o.startedAt < session.startedAt,
  )
  const out: Array<{ name: string; kg: number; previous: number }> = []
  for (const key of new Set(session.sets.map((x) => nameKey(x.exerciseName)))) {
    const now = loadProgression(
      [{ ...session, endedAt: session.endedAt ?? session.startedAt }],
      key,
    )[0]
    if (!now) continue
    const prev = personalRecord(loadProgression(before, key))
    if (prev && now.kg > prev.kg) {
      const name = session.sets.find((x) => nameKey(x.exerciseName) === key)!.exerciseName
      out.push({ name, kg: now.kg, previous: prev.kg })
    }
  }
  return out
}

/** Allenamenti completati per settimana (lun–dom), le ultime `weeks` settimane fino a `today`. */
export function workoutsPerWeek(sessions: WorkoutSession[], today: DayKey, weeks: number) {
  const last = weekStartKey(today)
  const rows = Array.from({ length: weeks }, (_, i) => ({
    week: addDaysKey(last, -7 * (weeks - 1 - i)),
    count: 0,
  }))
  for (const s of sessions.filter(isFinished)) {
    const row = rows.find((r) => r.week === weekStartKey(s.day))
    if (row) row.count++
  }
  return rows
}

/** Giorni (logici) con almeno un allenamento completato → numero di allenamenti. */
export function trainingDays(sessions: WorkoutSession[]) {
  const map = new Map<DayKey, number>()
  for (const s of sessions.filter(isFinished)) map.set(s.day, (map.get(s.day) ?? 0) + 1)
  return map
}

/** Settimane consecutive (fino a questa) con almeno un allenamento; questa conta solo se già fatta. */
export function weekStreak(sessions: WorkoutSession[], today: DayKey) {
  const weeks = new Set(sessions.filter(isFinished).map((s) => weekStartKey(s.day)))
  let w = weekStartKey(today)
  if (!weeks.has(w)) w = addDaysKey(w, -7)
  let n = 0
  while (weeks.has(w)) {
    n++
    w = addDaysKey(w, -7)
  }
  return n
}

/** Secondi rimanenti del recupero. */
export function restRemaining(restEndsAt: string | null | undefined, now: number) {
  if (!restEndsAt) return 0
  return Math.max(0, (new Date(restEndsAt).getTime() - now) / 1000)
}
