import { useEffect, useState } from 'react'
import { useSettingMaybe } from '@/db/settings'
import { auth, useAuth } from '@/sync/auth'
import { notificationSupport } from './notifications'
import { pushConfigured, pushStore } from './push'

// uscendo dall'account il server smette di mandare push a questo dispositivo
if (pushConfigured) auth.onBeforeSignOut(() => pushStore.signOut())

/**
 * Tiene allineata l'iscrizione Web Push di questo dispositivo (vedi push.ts): attiva con account
 * collegato + notifica del check-in accesa + permesso del browser concesso, altrimenti cancellata.
 * Ricontrolla quando l'app torna in primo piano o online (il permesso o l'iscrizione possono
 * cambiare da fuori).
 */
export function PushNotifier() {
  const { status, user } = useAuth()
  const checkin = useSettingMaybe('checkin')
  const [permission, setPermission] = useState(notificationSupport)

  const known = status !== 'loading' && !!checkin
  const userId = status === 'signedIn' ? (user?.id ?? null) : null
  const enabled = !!checkin?.notificationsEnabled && permission === 'granted'

  useEffect(() => {
    if (!pushConfigured || !known) return
    void pushStore.sync({ userId, enabled })
  }, [known, userId, enabled])

  useEffect(() => {
    if (!pushConfigured) return
    const recheck = () => {
      setPermission(notificationSupport())
      if (document.visibilityState === 'visible') void pushStore.retry()
    }
    window.addEventListener('online', recheck)
    document.addEventListener('visibilitychange', recheck)
    return () => {
      window.removeEventListener('online', recheck)
      document.removeEventListener('visibilitychange', recheck)
    }
  }, [])

  return null
}
