/**
 * Notifiche del check-in lato pagina (Notification API + service worker).
 * Limiti: senza server (Web Push) le notifiche programmate non sono garantite ad app chiusa,
 * vedi README. Il fallback in app (modal + banner) resta sempre attivo.
 */
import { isIos, isStandalone } from '@/app/pwa/install'
import {
  CHECKIN_NOTIFICATION,
  CHECKIN_NOTIFICATION_TAG,
  PERIODIC_SYNC_TAG,
  checkinUrl,
} from './notifyLogic'

export type NotificationSupport =
  | 'granted'
  | 'denied'
  | 'default'
  /** iPhone/iPad da Safari: le notifiche ci sono solo con l'app aggiunta alla schermata Home. */
  | 'ios-install'
  | 'unsupported'

export function notificationSupport(): NotificationSupport {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return isIos() && !isStandalone() ? 'ios-install' : 'unsupported'
  }
  return Notification.permission
}

export async function requestNotificationPermission(): Promise<NotificationSupport> {
  const s = notificationSupport()
  if (s !== 'default') return s
  return Notification.requestPermission()
}

/** Registrazione del service worker, se c'è (in sviluppo non c'è). */
async function swRegistration() {
  if (!('serviceWorker' in navigator)) return undefined
  return navigator.serviceWorker.getRegistration().catch(() => undefined)
}

async function show(title: string, body: string, url: string, tag: string) {
  const options: NotificationOptions = {
    body,
    tag,
    icon: '/icons/icon-192.png',
    badge: '/icons/icon-192.png',
    data: { url },
    lang: 'it',
  }
  const reg = await swRegistration()
  if (reg) return reg.showNotification(title, options)
  // senza service worker (es. npm run dev): notifica semplice della pagina
  const n = new Notification(title, options)
  n.onclick = () => {
    window.focus()
    window.location.assign(url)
  }
}

export function showCheckinNotification(day: string) {
  return show(
    CHECKIN_NOTIFICATION.title,
    CHECKIN_NOTIFICATION.body,
    checkinUrl(day),
    CHECKIN_NOTIFICATION_TAG,
  )
}

export function showTestNotification() {
  return show('UrLife', 'Le notifiche funzionano 👌', '/impostazioni?tab=checkin', 'urlife-test')
}

/** Periodic Background Sync: non è nei tipi standard del DOM. */
interface PeriodicSyncManager {
  register: (tag: string, opts: { minInterval: number }) => Promise<void>
  unregister: (tag: string) => Promise<void>
}

/**
 * Chiede al browser di svegliare il service worker ogni tanto (circa ogni ora) per controllare il
 * check-in ad app chiusa. Funziona solo su Chrome/Edge con l'app installata, e il browser decide
 * quando (in base a quanto la usi): è un aiuto, non una garanzia. Restituisce true se attivo.
 */
export async function setPeriodicCheck(enabled: boolean) {
  const reg = await swRegistration()
  const sync = (
    reg as (ServiceWorkerRegistration & { periodicSync?: PeriodicSyncManager }) | undefined
  )?.periodicSync
  if (!sync) return false
  try {
    if (!enabled) {
      await sync.unregister(PERIODIC_SYNC_TAG)
      return false
    }
    const perm = await navigator.permissions
      ?.query({ name: 'periodic-background-sync' as PermissionName })
      .catch(() => null)
    if (perm && perm.state !== 'granted') return false
    await sync.register(PERIODIC_SYNC_TAG, { minInterval: 60 * 60 * 1000 })
    return true
  } catch {
    return false
  }
}

// ----- Web Push (non ancora usato: serve un server, vedi README) -----

function base64UrlToBytes(base64Url: string) {
  const pad = '='.repeat((4 - (base64Url.length % 4)) % 4)
  const raw = atob((base64Url + pad).replace(/-/g, '+').replace(/_/g, '/'))
  return Uint8Array.from(raw, (ch) => ch.charCodeAt(0))
}

/**
 * Iscrive questo dispositivo alle notifiche push con la chiave pubblica VAPID del server.
 * Il risultato (endpoint + chiavi) va mandato al server, che all'orario del check-in invia il push;
 * il service worker (evento `push` in src/sw/sw.ts) mostra già la notifica.
 */
export async function subscribeToPush(vapidPublicKey: string) {
  const reg = await swRegistration()
  if (!reg || !('pushManager' in reg)) throw new Error('Web Push non supportato')
  const sub =
    (await reg.pushManager.getSubscription()) ??
    (await reg.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: base64UrlToBytes(vapidPublicKey),
    }))
  return sub.toJSON()
}
