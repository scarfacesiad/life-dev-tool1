import { useSetting } from '@/db/settings'
import { useNow } from '@/lib/useNow'
import { useToday } from '@/lib/useToday'
import { useDoneDaysMaybe } from './api'
import { reminderDay } from './logic'

/**
 * Giorno del check-in da ricordare ora (oggi dopo l'orario impostato, o ieri fino alle 12:00),
 * oppure null. Null anche mentre i dati caricano, per non mostrare promemoria a vuoto.
 */
export function useCheckinReminderDay() {
  const today = useToday()
  const now = useNow(30_000)
  const { time } = useSetting('checkin')
  const done = useDoneDaysMaybe()
  if (!done) return null
  return reminderDay(today, time, done, new Date(now))
}
