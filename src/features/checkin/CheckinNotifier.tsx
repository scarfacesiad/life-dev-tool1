import { useEffect } from 'react'
import { setSetting, useSettingMaybe } from '@/db/settings'
import { useToday } from '@/lib/useToday'
import { useDoneDaysMaybe } from './api'
import { notificationSupport, setPeriodicCheck, showCheckinNotification } from './notifications'
import { msUntilCheck, notificationDay, type CheckinNotifyState } from './notifyLogic'

/**
 * Programma la notifica del check-in mentre UrLife è aperta (anche in un'altra scheda o in
 * background). Se all'orario la pagina è in primo piano basta il promemoria in app: il giorno
 * viene solo segnato come "già ricordato", così il service worker non notifica di nuovo.
 */
export function CheckinNotifier() {
  const checkin = useSettingMaybe('checkin')
  const general = useSettingMaybe('general')
  const done = useDoneDaysMaybe()
  const today = useToday()

  const enabled = !!checkin?.notificationsEnabled

  // controllo periodico del service worker ad app chiusa (dove il browser lo permette)
  useEffect(() => {
    if (!checkin) return
    void setPeriodicCheck(enabled && notificationSupport() === 'granted')
  }, [checkin, enabled])

  useEffect(() => {
    if (!checkin || !general || !done) return
    if (!enabled || notificationSupport() !== 'granted') return
    const state: CheckinNotifyState = {
      enabled,
      time: checkin.time,
      dayEndHour: general.dayEndHour,
      lastNotifiedDay: checkin.lastNotifiedDay,
    }
    const isDone = (d: string) => done.has(d)
    const wait = msUntilCheck(state, new Date(), isDone)
    if (wait == null) return
    const timer = window.setTimeout(async () => {
      const day = notificationDay(state, new Date(), isDone)
      if (!day) return
      if (document.visibilityState !== 'visible') {
        await showCheckinNotification(day).catch(() => {})
      }
      await setSetting('checkin', { lastNotifiedDay: day })
    }, wait)
    return () => window.clearTimeout(timer)
  }, [checkin, general, done, enabled, today])

  return null
}
