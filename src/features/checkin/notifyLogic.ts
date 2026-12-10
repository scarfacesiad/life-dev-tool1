/**
 * Logica pura della notifica del check-in, condivisa dalla pagina e dal service worker:
 * niente DOM, niente Dexie, niente variabili globali (la fine giornata arriva come parametro).
 */

export const CHECKIN_NOTIFICATION_TAG = 'urlife-checkin'
export const PERIODIC_SYNC_TAG = 'urlife-checkin-reminder'

/** Dopo quante ore dall'orario del check-in non si notifica più (niente notifiche nel cuore della notte). */
export const NOTIFY_WINDOW_HOURS = 3

export const CHECKIN_NOTIFICATION = {
  title: 'È ora del tuo check-in 🌙',
  body: 'Cinque domande veloci per chiudere la giornata.',
}

export interface CheckinNotifyState {
  enabled: boolean
  /** "21:00" */
  time: string
  /** Ora di fine della giornata logica (0–12). */
  dayEndHour: number
  /** Ultimo giorno logico già notificato (o già ricordato in app). */
  lastNotifiedDay: string | null
}

const pad = (n: number) => String(n).padStart(2, '0')
const keyOf = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`

/** Giorno logico (aaaa-mm-gg) di un istante, come `logicalDay` in lib/dates. */
export function logicalDayAt(now: Date, dayEndHour: number) {
  return keyOf(new Date(now.getTime() - dayEndHour * 3_600_000))
}

/** Istante dell'orario del check-in nel giorno logico (prima della fine giornata = data successiva). */
export function checkinDueAt(day: string, time: string, dayEndHour: number) {
  const [y, m, d] = day.split('-').map(Number)
  const [h, min] = time.split(':').map(Number)
  const at = new Date(y, m - 1, d, h, min, 0, 0)
  if (h < dayEndHour) at.setDate(at.getDate() + 1)
  return at
}

/**
 * Giorno per cui mandare adesso la notifica, oppure null:
 * attiva, orario passato da meno di NOTIFY_WINDOW_HOURS, check-in non fatto, non ancora notificato.
 */
export function notificationDay(
  state: CheckinNotifyState,
  now: Date,
  isDone: (day: string) => boolean,
): string | null {
  if (!state.enabled) return null
  const day = logicalDayAt(now, state.dayEndHour)
  if (state.lastNotifiedDay === day || isDone(day)) return null
  const due = checkinDueAt(day, state.time, state.dayEndHour).getTime()
  const t = now.getTime()
  if (t < due || t >= due + NOTIFY_WINDOW_HOURS * 3_600_000) return null
  return day
}

/**
 * Millisecondi da aspettare prima di controllare di nuovo (0 = adesso), o null se oggi non c'è
 * più niente da notificare.
 */
export function msUntilCheck(
  state: CheckinNotifyState,
  now: Date,
  isDone: (day: string) => boolean,
): number | null {
  if (!state.enabled) return null
  const day = logicalDayAt(now, state.dayEndHour)
  if (state.lastNotifiedDay === day || isDone(day)) return null
  const due = checkinDueAt(day, state.time, state.dayEndHour).getTime()
  const t = now.getTime()
  if (t >= due + NOTIFY_WINDOW_HOURS * 3_600_000) return null
  return Math.max(0, due - t)
}

/** Indirizzo da aprire toccando la notifica. */
export const checkinUrl = (day: string) => `/checkin?day=${day}`
