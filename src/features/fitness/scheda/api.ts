import { addMinutes } from 'date-fns'
import { db } from '@/db/db'
import { useLive, useLiveMaybe } from '@/db/hooks'
import { repos, type NewRecord } from '@/db/repo'
import { getSetting } from '@/db/settings'
import type {
  CalendarEvent,
  DayKey,
  Exercise,
  ID,
  Weekday,
  WorkoutDay,
  WorkoutPlan,
  WorkoutSession,
} from '@/db/types'
import { createEvent } from '@/features/calendario/api'
import { NO_REPEAT } from '@/features/calendario/recurrence'
import { buildSessionSets, sessionSummary } from './stats'

// ---------- Letture ----------

export function usePlans() {
  return useLive(() => db.workoutPlans.toArray(), [], [] as WorkoutPlan[])
}

/** La scheda attiva (una sola); undefined mentre carica, null se non c'è. */
export function useActivePlan() {
  return useLiveMaybe(
    async () => (await db.workoutPlans.toArray()).find((p) => p.active) ?? null,
    [],
  )
}

export function usePlanDays(planId: ID | null | undefined) {
  return useLive(
    async () => (planId ? db.workoutDays.where('planId').equals(planId).sortBy('order') : []),
    [planId],
    [] as WorkoutDay[],
  )
}

/** Esercizi dei giorni indicati, per giorno e in ordine. */
export function useExercisesByDay(dayIds: ID[]) {
  const key = dayIds.join(',')
  return useLive(
    async () => {
      const ids = key ? key.split(',') : []
      const list = ids.length ? await db.exercises.where('dayId').anyOf(ids).toArray() : []
      const map = new Map<ID, Exercise[]>(ids.map((id) => [id, []]))
      for (const e of list.sort((a, b) => a.order - b.order)) map.get(e.dayId)?.push(e)
      return map
    },
    [key],
    new Map<ID, Exercise[]>(),
  )
}

/** Tutte le sessioni, dalla più vecchia. */
export function useSessions() {
  return useLive(
    () => db.workoutSessions.orderBy('startedAt').toArray(),
    [],
    [] as WorkoutSession[],
  )
}

export function useSession(id: ID | null) {
  return useLiveMaybe(async () => (id ? ((await db.workoutSessions.get(id)) ?? null) : null), [id])
}

/** L'evento del calendario collegato (se esiste ancora). */
export function useSessionEvent(session: WorkoutSession | null | undefined) {
  const eventId = session?.eventId ?? null
  return useLive(
    async () => (eventId ? ((await db.events.get(eventId)) ?? null) : null),
    [eventId],
    null as CalendarEvent | null,
  )
}

// ---------- Annulla ----------

type Snapshot = {
  plans?: WorkoutPlan[]
  days?: WorkoutDay[]
  exercises?: Exercise[]
  sessions?: WorkoutSession[]
  events?: CalendarEvent[]
}
export type Undo = () => Promise<void>

/** Rimette i record eliminati (e toglie i tombstone). */
function undoFor(s: Snapshot): Undo {
  return () =>
    db.transaction(
      'rw',
      [db.workoutPlans, db.workoutDays, db.exercises, db.workoutSessions, db.events, db.tombstones],
      async () => {
        const ids: ID[] = []
        const put = async <T extends { id: ID }>(
          table: { bulkPut: (x: T[]) => unknown },
          rows?: T[],
        ) => {
          if (!rows?.length) return
          await table.bulkPut(rows)
          ids.push(...rows.map((r) => r.id))
        }
        await put(db.workoutPlans, s.plans)
        await put(db.workoutDays, s.days)
        await put(db.exercises, s.exercises)
        await put(db.workoutSessions, s.sessions)
        await put(db.events, s.events)
        await db.tombstones.bulkDelete(ids)
      },
    )
}

// ---------- Schede ----------

/** Nuova scheda attiva: quella attiva di prima va in archivio. */
export async function createPlan(name: string) {
  return db.transaction('rw', db.workoutPlans, async () => {
    const now = new Date().toISOString()
    for (const p of await db.workoutPlans.toArray())
      if (p.active) await repos.workoutPlans.update(p.id, { active: false, archivedAt: now })
    return repos.workoutPlans.add({
      name: name.trim() || 'La mia scheda',
      active: true,
      archivedAt: null,
    })
  })
}

export const renamePlan = (p: WorkoutPlan, name: string) =>
  repos.workoutPlans.update(p.id, { name: name.trim() || p.name })

/** Rende attiva una scheda archiviata (l'attiva va in archivio). */
export async function activatePlan(plan: WorkoutPlan) {
  await db.transaction('rw', db.workoutPlans, async () => {
    const now = new Date().toISOString()
    for (const p of await db.workoutPlans.toArray())
      if (p.active && p.id !== plan.id)
        await repos.workoutPlans.update(p.id, { active: false, archivedAt: now })
    await repos.workoutPlans.update(plan.id, { active: true, archivedAt: null })
  })
}

export async function archivePlan(plan: WorkoutPlan) {
  await repos.workoutPlans.update(plan.id, { active: false, archivedAt: new Date().toISOString() })
}

/** Elimina una scheda con giorni ed esercizi (le sessioni dello storico restano). */
export async function deletePlan(plan: WorkoutPlan): Promise<Undo> {
  return db.transaction(
    'rw',
    [db.workoutPlans, db.workoutDays, db.exercises, db.tombstones],
    async () => {
      const days = await db.workoutDays.where('planId').equals(plan.id).toArray()
      const exercises = await db.exercises
        .where('dayId')
        .anyOf(days.map((d) => d.id))
        .toArray()
      await repos.exercises.remove(exercises.map((e) => e.id))
      await repos.workoutDays.remove(days.map((d) => d.id))
      await repos.workoutPlans.remove(plan.id)
      return undoFor({ plans: [plan], days, exercises })
    },
  )
}

// ---------- Giorni ----------

export interface DayInput {
  name: string
  weekdays: Weekday[]
}

/**
 * Salva un giorno della scheda. Un giorno della settimana appartiene a un solo giorno della
 * scheda: se era di un altro, passa a questo.
 */
export async function saveDay(planId: ID, input: DayInput, existing?: WorkoutDay) {
  return db.transaction('rw', db.workoutDays, async () => {
    const days = await db.workoutDays.where('planId').equals(planId).toArray()
    for (const d of days) {
      if (d.id === existing?.id) continue
      const kept = d.weekdays.filter((w) => !input.weekdays.includes(w))
      if (kept.length !== d.weekdays.length)
        await repos.workoutDays.update(d.id, { weekdays: kept })
    }
    const data = { name: input.name.trim(), weekdays: [...input.weekdays].sort() }
    if (existing) {
      await repos.workoutDays.update(existing.id, data)
      return { ...existing, ...data }
    }
    const order = days.reduce((m, d) => Math.max(m, d.order + 1), 0)
    return repos.workoutDays.add({ planId, ...data, order })
  })
}

export async function deleteDay(day: WorkoutDay): Promise<Undo> {
  return db.transaction('rw', db.workoutDays, db.exercises, db.tombstones, async () => {
    const exercises = await db.exercises.where('dayId').equals(day.id).toArray()
    await repos.exercises.remove(exercises.map((e) => e.id))
    await repos.workoutDays.remove(day.id)
    return undoFor({ days: [day], exercises })
  })
}

// ---------- Esercizi ----------

export type ExerciseInput = Omit<NewRecord<Exercise>, 'dayId' | 'order'>

export async function saveExercise(dayId: ID, input: ExerciseInput, existing?: Exercise) {
  const data = { ...input, name: input.name.trim(), notes: input.notes.trim() }
  if (existing) return repos.exercises.update(existing.id, data)
  const last = await db.exercises.where('dayId').equals(dayId).toArray()
  const order = last.reduce((m, e) => Math.max(m, e.order + 1), 0)
  return repos.exercises.add({ ...data, dayId, order })
}

export async function deleteExercise(e: Exercise): Promise<Undo> {
  await repos.exercises.remove(e.id)
  return undoFor({ exercises: [e] })
}

export async function reorderExercises(ids: ID[]) {
  await db.transaction('rw', db.exercises, async () => {
    await Promise.all(ids.map((id, i) => repos.exercises.update(id, { order: i })))
  })
}

// ---------- Sessioni ----------

/** Inizia una sessione del giorno della scheda, precompilata con l'ultima volta. */
export async function startSession(day: WorkoutDay, today: DayKey) {
  const [exercises, history] = await Promise.all([
    db.exercises.where('dayId').equals(day.id).sortBy('order'),
    db.workoutSessions.toArray(),
  ])
  return repos.workoutSessions.add({
    day: today,
    planId: day.planId,
    dayId: day.id,
    name: day.name,
    startedAt: new Date().toISOString(),
    endedAt: null,
    sets: buildSessionSets(exercises, history),
    eventId: null,
    restEndsAt: null,
    restTotalSec: null,
  })
}

export const updateSession = (id: ID, patch: Partial<WorkoutSession>) =>
  repos.workoutSessions.update(id, patch)

/** Chiude la sessione; con l'opzione "sempre nel calendario" crea anche il blocco. */
export async function finishSession(
  id: ID,
  sets: WorkoutSession['sets'],
  notes?: WorkoutSession['notes'],
) {
  await repos.workoutSessions.update(id, {
    sets,
    ...(notes ? { notes } : {}),
    endedAt: new Date().toISOString(),
    restEndsAt: null,
    restTotalSec: null,
  })
  const { addWorkoutsAutomatically } = await getSetting('calendar')
  const session = await db.workoutSessions.get(id)
  if (addWorkoutsAutomatically && session && !session.eventId) await addSessionToCalendar(session)
  return session
}

/** Elimina la sessione (e il suo blocco nel calendario). */
export async function deleteSession(s: WorkoutSession): Promise<Undo> {
  return db.transaction('rw', db.workoutSessions, db.events, db.tombstones, async () => {
    const event = s.eventId ? await db.events.get(s.eventId) : undefined
    if (event) await repos.events.remove(event.id)
    await repos.workoutSessions.remove(s.id)
    return undoFor({ sessions: [s], events: event ? [event] : [] })
  })
}

/** Categoria del calendario per gli allenamenti: "Palestra" se c'è, altrimenti quella predefinita. */
async function workoutCategory() {
  const cats = await db.calendarCategories.toArray()
  const gym = cats.find((c) => c.name.trim().toLowerCase() === 'palestra')
  return gym?.id ?? (await getSetting('calendar')).defaultCategoryId
}

/** Crea il blocco della sessione nel calendario (dall'inizio alla fine reali). */
export async function addSessionToCalendar(s: WorkoutSession) {
  const start = new Date(s.startedAt)
  const end = s.endedAt ? new Date(s.endedAt) : addMinutes(start, 60)
  const sum = sessionSummary(s)
  return db.transaction(
    'rw',
    db.events,
    db.workoutSessions,
    db.calendarCategories,
    db.settings,
    async () => {
      const ev = await createEvent(
        {
          title: s.name,
          allDay: false,
          start: start.toISOString(),
          end: (end.getTime() - start.getTime() < 15 * 60000
            ? addMinutes(start, 15)
            : end
          ).toISOString(),
          categoryId: await workoutCategory(),
          description: `${sum.setsDone} serie · ${sum.exercises} esercizi`,
          repeat: NO_REPEAT,
        },
        { workoutSessionId: s.id },
      )
      await repos.workoutSessions.update(s.id, { eventId: ev.id })
      return ev
    },
  )
}

export async function removeSessionFromCalendar(s: WorkoutSession) {
  await db.transaction('rw', db.events, db.workoutSessions, db.tombstones, async () => {
    if (s.eventId && (await db.events.get(s.eventId))) await repos.events.remove(s.eventId)
    await repos.workoutSessions.update(s.id, { eventId: null })
  })
}
