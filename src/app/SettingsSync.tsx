import { useEffect } from 'react'
import { useSetting } from '@/db/settings'
import { setDayEndHour } from '@/lib/dates'

/** Applica al codice "non React" le impostazioni globali (es. fine giornata alle 04:00). */
export function SettingsSync() {
  const general = useSetting('general')
  useEffect(() => {
    setDayEndHour(general.dayEndHour)
  }, [general.dayEndHour])
  return null
}
