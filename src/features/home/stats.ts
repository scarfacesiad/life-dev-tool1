import type { Checkin, CheckinQuestion, DayKey, Goal } from '@/db/types'
import { addDaysKey } from '@/lib/dates'
import { isDone } from '@/features/checkin/logic'
import { isNumericQuestion, normalize } from '@/features/checkin/stats'
import { sortGoals } from '@/features/obiettivi/stats'
import { touchesDay, type Occurrence } from '@/features/calendario/layout'

// ---------- Saluto ----------

/** Saluto per ora del giorno (decisione 6): 05–13 Buongiorno, 13–18 Buon pomeriggio, poi Buonasera. */
export function greeting(hour: number): string {
  if (hour >= 5 && hour < 13) return 'Buongiorno'
  if (hour >= 13 && hour < 18) return 'Buon pomeriggio'
  return 'Buonasera'
}

export function greetingTitle(hour: number, name: string) {
  const n = name.trim()
  return n ? `${greeting(hour)}, ${n}!` : `${greeting(hour)}!`
}

// ---------- To-do ----------

/** Articolo davanti a una percentuale: "l'8%", "l'80%", "il 45%". */
export function percentArticle(n: number) {
  return [1, 8, 11, 18].includes(n) || (n >= 80 && n <= 89) ? "l'" : 'il '
}

/** Titolo della card to-do (stile "You're 45% to your daily goal"). */
export function todoHeadline(done: number, total: number) {
  if (!total) return 'Nessuna to-do per oggi'
  if (done === total) return 'Tutte le to-do fatte! 🎉'
  if (!done) return total === 1 ? 'Hai 1 to-do da fare oggi' : `Hai ${total} to-do da fare oggi`
  const pct = Math.round((done / total) * 100)
  return `Hai fatto ${percentArticle(pct)}${pct}% delle to-do di oggi`
}

// ---------- Obiettivi ----------

/** Obiettivi a breve termine attivi più urgenti (scaduti e scadenza più vicina prima). */
export function urgentGoals(goals: Goal[], n = 3): Goal[] {
  return sortGoals(goals.filter((g) => g.status === 'active' && g.horizon === 'short')).slice(0, n)
}

// ---------- Umore ----------

/** Domanda dell'umore: "Com'è andata la giornata" se c'è, altrimenti la prima numerica. */
export function moodQuestion(questions: CheckinQuestion[]): CheckinQuestion | undefined {
  return questions.find((q) => q.builtinKey === 'giornata') ?? questions.find(isNumericQuestion)
}

export interface MoodDay {
  day: DayKey
  /** Punteggio 1–10, null se quel giorno non c'è un check-in completato. */
  score: number | null
}

/** Ultimi `n` giorni fino a oggi (incluso) con il punteggio della domanda dell'umore. */
export function moodWeek(
  checkins: Checkin[],
  question: CheckinQuestion | undefined,
  today: DayKey,
  n = 7,
): MoodDay[] {
  const byDay = new Map(checkins.filter(isDone).map((c) => [c.day, c]))
  return Array.from({ length: n }, (_, i) => {
    const day = addDaysKey(today, i - n + 1)
    const c = byDay.get(day)
    const score = question && c ? normalize(question.type, c.answers[question.id]?.value) : null
    return { day, score }
  })
}

export function moodAverage(days: MoodDay[]): number | null {
  const scores = days.map((d) => d.score).filter((s): s is number => s != null)
  return scores.length ? scores.reduce((a, b) => a + b, 0) / scores.length : null
}

// ---------- Eventi di oggi ----------

export type EventState = 'past' | 'now' | 'next'

export interface TodayAgenda {
  allDay: Occurrence[]
  timed: Array<{ occ: Occurrence; state: EventState }>
}

/** Eventi che toccano il giorno di calendario `day`, divisi tra "tutto il giorno" e con orario. */
export function todayAgenda(occs: Occurrence[], day: DayKey, now: Date): TodayAgenda {
  const touching = occs.filter((o) => touchesDay(o, day))
  return {
    allDay: touching.filter((o) => o.event.allDay),
    timed: touching
      .filter((o) => !o.event.allDay)
      .map((occ) => ({
        occ,
        state: (occ.end <= now ? 'past' : occ.start <= now ? 'now' : 'next') as EventState,
      })),
  }
}
