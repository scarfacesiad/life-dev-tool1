import { useSyncExternalStore } from 'react'
import type { RealtimeChannel, SupabaseClient } from '@supabase/supabase-js'
import { db } from '@/db/db'
import { onLocalWrite } from '@/db/stamp'
import { clearAllData } from '@/features/impostazioni/dati/backup'
import {
  applyRemoteTheme,
  getStoredTheme,
  resetThemeToFactory,
  THEME_CHANGED_EVENT,
} from '@/theme/themeSettings'
import { auth, type AuthUser } from './auth'
import { authErrorMessage } from './authErrors'
import { getSupabase } from './client'
import {
  createSyncEngine,
  type RemoteRow,
  type SyncCursor,
  type SyncEngine,
  type SyncResult,
} from './engine'
import { forgetSyncProgress, localCursorStore, supabaseRemote } from './remote'

/**
 * Quando sincronizzare: all'accesso, poco dopo ogni modifica, al ritorno online, quando l'app
 * torna in primo piano, appena un altro dispositivo salva qualcosa (Supabase Realtime) e, come
 * rete di sicurezza, ogni minuto (ogni 5 minuti se Realtime è collegato). Se fallisce riprova da
 * sola (sempre più di rado). Senza account non fa niente.
 *
 * Se sul dispositivo ci sono i dati di un **altro account** (ultimo account sincronizzato diverso
 * da quello appena entrato) la sync resta ferma finché l'utente non sceglie se unirli o cancellarli
 * (`chooseAccountData`).
 */

export type SyncPhase =
  'off' | 'needsChoice' | 'pending' | 'syncing' | 'synced' | 'offline' | 'error'

export interface SyncStatus {
  phase: SyncPhase
  lastSyncAt: string | null
  error: string | null
  /** Aggiornamento istantaneo da altri dispositivi attivo. */
  live: boolean
  /** Con `needsChoice`: email dell'account a cui appartengono i dati di questo dispositivo. */
  otherAccount: string | null
}

/** Avvisi da mostrare una volta (toast). */
export type SyncNotice = { kind: 'linked'; pulled: number; pushed: number }

const AFTER_WRITE_MS = 1_500
const AFTER_REMOTE_MS = 400
const EVERY_MS = 60_000
const EVERY_LIVE_MS = 5 * 60_000
const RETRY_MIN_MS = 15_000
const RETRY_MAX_MS = 5 * 60_000

let status: SyncStatus = {
  phase: 'off',
  lastSyncAt: null,
  error: null,
  live: false,
  otherAccount: null,
}
const listeners = new Set<() => void>()
const setStatus = (patch: Partial<SyncStatus>) => {
  status = { ...status, ...patch }
  listeners.forEach((l) => l())
}

const noticeListeners = new Set<(n: SyncNotice) => void>()
/** Avvisi della sync (es. "dati uniti al primo collegamento"). */
export function onSyncNotice(listener: (n: SyncNotice) => void) {
  noticeListeners.add(listener)
  return () => {
    noticeListeners.delete(listener)
  }
}

let engine: SyncEngine | null = null
let channel: { client: SupabaseClient; channel: RealtimeChannel } | null = null
let waitingUser: AuthUser | null = null
let timer: ReturnType<typeof setTimeout> | null = null
let retryMs = RETRY_MIN_MS
let lastRunAt = 0
let lastNotified: SyncResult | null = null
let started = false

const isOffline = () => typeof navigator !== 'undefined' && navigator.onLine === false

function isNetworkError(e: unknown) {
  const msg = String((e as { message?: string })?.message ?? '').toLowerCase()
  return (
    isOffline() || msg.includes('fetch') || msg.includes('network') || msg.includes('load failed')
  )
}

/**
 * Serve chiedere cosa fare dei dati locali? Sì se l'ultimo account sincronizzato su questo
 * dispositivo è un altro. Al primo collegamento (nessun account prima) si uniscono e basta.
 */
export function needsAccountChoice(cursor: SyncCursor | null, userId: string): boolean {
  return !!cursor && cursor.userId !== userId
}

function schedule(delayMs: number) {
  if (!engine) return
  if (timer) clearTimeout(timer)
  if (delayMs > 0 && status.phase !== 'syncing') setStatus({ phase: 'pending' })
  timer = setTimeout(() => {
    timer = null
    void run()
  }, delayMs)
}

async function run(): Promise<boolean> {
  const current = engine
  if (!current) return false
  if (isOffline()) {
    setStatus({ phase: 'offline', error: null })
    return false
  }
  lastRunAt = Date.now()
  setStatus({ phase: 'syncing', error: null })
  try {
    const result = await current.sync()
    if (engine !== current) return false // nel frattempo è uscito o ha cambiato account
    retryMs = RETRY_MIN_MS
    setStatus({ phase: 'synced', lastSyncAt: new Date().toISOString(), error: null })
    // due chiamate durante lo stesso giro ricevono lo stesso risultato: l'avviso va dato una volta
    if (result.firstLink && result !== lastNotified) {
      lastNotified = result
      noticeListeners.forEach((l) =>
        l({ kind: 'linked', pulled: result.pulled, pushed: result.pushed }),
      )
    }
    return true
  } catch (e) {
    if (engine !== current) return false
    const offline = isNetworkError(e)
    setStatus({ phase: offline ? 'offline' : 'error', error: offline ? null : authErrorMessage(e) })
    schedule(retryMs)
    retryMs = Math.min(retryMs * 2, RETRY_MAX_MS)
    return false
  }
}

function closeChannel() {
  if (channel) void channel.client.removeChannel(channel.channel)
  channel = null
  setStatus({ live: false })
}

function stop() {
  engine = null
  waitingUser = null
  if (timer) clearTimeout(timer)
  timer = null
  closeChannel()
}

/** Ascolta le modifiche degli altri dispositivi: ognuna fa partire un giro (il download fa il resto). */
function openChannel(client: SupabaseClient, userId: string) {
  closeChannel()
  let subscribedBefore = false
  const ch = client
    .channel(`records:${userId}`)
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'records', filter: `user_id=eq.${userId}` },
      (payload) => {
        const row = payload.new as Partial<RemoteRow> | undefined
        // le righe appena inviate da qui tornano indietro: non serve un altro giro
        if (row?.tbl && row.id && row.updated_at && engine?.knows(row as RemoteRow)) return
        schedule(AFTER_REMOTE_MS)
      },
    )
    .subscribe((state) => {
      if (channel?.channel !== ch) return
      const live = state === 'SUBSCRIBED'
      setStatus({ live })
      // ricollegato dopo un'interruzione: nel frattempo potrebbe essersi perso qualcosa
      if (live && subscribedBefore) schedule(0)
      if (live) subscribedBefore = true
    })
  channel = { client, channel: ch }
}

async function startEngine(user: AuthUser) {
  const client = await getSupabase()
  if (!client) return
  const { status: authStatus, user: current } = auth.getState()
  if (authStatus !== 'signedIn' || current?.id !== user.id) return // nel frattempo è cambiato
  waitingUser = null
  engine = createSyncEngine({
    db,
    remote: supabaseRemote(client, user.id),
    userId: user.id,
    email: user.email,
    cursors: localCursorStore,
    theme: { get: getStoredTheme, applyRemote: applyRemoteTheme },
  })
  setStatus({ otherAccount: null })
  retryMs = RETRY_MIN_MS
  schedule(0)
  openChannel(client, user.id)
}

async function onAuthChange() {
  const { status: authStatus, user } = auth.getState()
  if (authStatus !== 'signedIn' || !user) {
    stop()
    setStatus({ phase: 'off', error: null, otherAccount: null })
    return
  }
  if (engine?.userId === user.id || waitingUser?.id === user.id) return
  stop()
  const cursor = localCursorStore.load()
  if (needsAccountChoice(cursor, user.id)) {
    waitingUser = user
    setStatus({ phase: 'needsChoice', error: null, otherAccount: cursor?.email ?? null })
    return
  }
  await startEngine(user)
}

/**
 * Risposta alla domanda sul cambio di account: `merge` unisce i dati di questo dispositivo al
 * nuovo account; `replace` li cancella da qui (restano nell'altro account) e scarica quelli nuovi.
 */
export async function chooseAccountData(choice: 'merge' | 'replace') {
  const user = waitingUser
  if (!user) return
  if (choice === 'replace') {
    await clearAllData() // solo da questo dispositivo, senza "timbrare" niente
    resetThemeToFactory()
  }
  forgetSyncProgress()
  await startEngine(user)
}

/** Avvia la sync automatica (una volta, all'avvio dell'app). */
export function startSyncManager() {
  if (started || typeof window === 'undefined') return
  started = true
  auth.subscribe(() => void onAuthChange())
  void onAuthChange()
  // le scritture "raw" sono quelle della sync stessa: non fanno ripartire niente
  onLocalWrite((raw) => {
    if (!raw) schedule(AFTER_WRITE_MS)
  })
  window.addEventListener(THEME_CHANGED_EVENT, () => schedule(AFTER_WRITE_MS))
  window.addEventListener('online', () => schedule(0))
  window.addEventListener('offline', () => engine && setStatus({ phase: 'offline' }))
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') schedule(0)
  })
  setInterval(() => {
    const every = status.live ? EVERY_LIVE_MS : EVERY_MS
    if (
      document.visibilityState === 'visible' &&
      status.phase !== 'syncing' &&
      !timer &&
      Date.now() - lastRunAt >= every - 1_000
    )
      schedule(0)
  }, EVERY_MS)
}

/** "Sincronizza ora". */
export function syncNow(): Promise<boolean> {
  if (timer) clearTimeout(timer)
  timer = null
  return run()
}

export function useSyncStatus(): SyncStatus {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l)
      return () => listeners.delete(l)
    },
    () => status,
    () => status,
  )
}
