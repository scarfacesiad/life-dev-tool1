import { useEffect } from 'react'
import { useSetting } from '@/db/settings'
import { setDayEndHour } from '@/lib/dates'
import { initBackupReminder } from '@/features/impostazioni/dati/backup'

/** Applica al codice "non React" le impostazioni globali (es. fine giornata alle 04:00). */
export function SettingsSync() {
  const general = useSetting('general')
  useEffect(() => {
    setDayEndHour(general.dayEndHour)
  }, [general.dayEndHour])
  // il conto dei 7 giorni del promemoria di backup parte dal primo avvio (e dopo "cancella tutto")
  useEffect(() => {
    if (general.lastBackupReminder == null) void initBackupReminder()
  }, [general.lastBackupReminder])
  return null
}
