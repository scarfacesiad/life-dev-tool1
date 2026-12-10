/// <reference lib="webworker" />
/**
 * Service worker di UrLife (strategia injectManifest di vite-plugin-pwa):
 * - precache di tutta l'app → funziona offline dopo il primo caricamento;
 * - navigazioni (es. /money) servite da index.html (app a pagina singola);
 * - notifica del check-in: controllo periodico (Periodic Background Sync, solo Chrome/Edge con app
 *   installata) e tocco sulla notifica che apre il check-in;
 * - Web Push (Blocco 27): l'evento `push` mostra la notifica mandata dal server (Edge Function
 *   `checkin-push`), anche ad app chiusa.
 */
import { clientsClaim } from 'workbox-core'
import {
  cleanupOutdatedCaches,
  createHandlerBoundToURL,
  precacheAndRoute,
} from 'workbox-precaching'
import { NavigationRoute, registerRoute } from 'workbox-routing'
import {
  CHECKIN_NOTIFICATION,
  CHECKIN_NOTIFICATION_TAG,
  PERIODIC_SYNC_TAG,
  checkinUrl,
  logicalDayAt,
  notificationDay,
} from '../features/checkin/notifyLogic'
import { readCheckinSnapshot } from './checkinStore'

declare const self: ServiceWorkerGlobalScope & { __WB_MANIFEST: Array<string | { url: string }> }

precacheAndRoute(self.__WB_MANIFEST)
cleanupOutdatedCaches()
registerRoute(new NavigationRoute(createHandlerBoundToURL('index.html')))

// aggiornamenti: la pagina chiede di attivare la nuova versione ("Aggiorna")
self.addEventListener('message', (event) => {
  if (event.data?.type === 'SKIP_WAITING') void self.skipWaiting()
})
clientsClaim()

const ICON = '/icons/icon-192.png'

function show(title: string, body: string, url: string, tag: string) {
  return self.registration.showNotification(title, {
    body,
    tag,
    icon: ICON,
    badge: ICON,
    data: { url },
    lang: 'it',
  })
}

/** Controllo del check-in fatto dal service worker (app chiusa o in background). */
async function checkCheckin() {
  const now = new Date()
  const snap = await readCheckinSnapshot((h) => logicalDayAt(now, h))
  if (!snap) return
  const day = notificationDay(snap.state, now, snap.isDone)
  if (!day) return
  await show(
    CHECKIN_NOTIFICATION.title,
    CHECKIN_NOTIFICATION.body,
    checkinUrl(day),
    CHECKIN_NOTIFICATION_TAG,
  )
  await snap.markNotified(day)
}

interface PeriodicSyncEvent extends ExtendableEvent {
  tag: string
}
self.addEventListener('periodicsync', ((event: PeriodicSyncEvent) => {
  if (event.tag === PERIODIC_SYNC_TAG) event.waitUntil(checkCheckin())
}) as EventListener)

/** Dopo un push del check-in il controllo locale non deve notificare di nuovo lo stesso giorno. */
async function markPushedDay(url: string) {
  const day = new URL(url, self.location.origin).searchParams.get('day')
  if (!day) return
  const snap = await readCheckinSnapshot(() => day)
  await snap?.markNotified(day)
}

// Web Push: il server manda {title, body, url, tag}. Va sempre mostrata una notifica (su iPhone
// un push senza notifica fa revocare l'iscrizione).
self.addEventListener('push', (event) => {
  let data: { title?: string; body?: string; url?: string; tag?: string }
  try {
    data = event.data?.json() ?? {}
  } catch {
    data = { body: event.data?.text() }
  }
  const tag = data.tag ?? CHECKIN_NOTIFICATION_TAG
  const url = data.url ?? '/checkin'
  event.waitUntil(
    (async () => {
      await show(
        data.title ?? CHECKIN_NOTIFICATION.title,
        data.body ?? CHECKIN_NOTIFICATION.body,
        url,
        tag,
      )
      if (tag === CHECKIN_NOTIFICATION_TAG) await markPushedDay(url).catch(() => {})
    })(),
  )
})

// tocco sulla notifica: porta in primo piano UrLife (se è aperta) e apre la pagina giusta
self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const url: string = event.notification.data?.url ?? '/'
  event.waitUntil(
    (async () => {
      const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
      const client = windows.find((c) => new URL(c.url).origin === self.location.origin)
      if (client) {
        await client.focus()
        client.postMessage({ type: 'urlife:navigate', url })
        return
      }
      await self.clients.openWindow(url)
    })(),
  )
})
