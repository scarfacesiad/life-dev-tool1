import { useSyncExternalStore } from 'react'
import { db } from '@/db/db'
import { onLocalWrite } from '@/db/stamp'
import { applyRemoteTheme, getStoredTheme, THEME_CHANGED_EVENT } from '@/theme/themeSettings'
import { auth } from './auth'
import { authErrorMessage } from './authErrors'
import { getSupabase } from './client'
import { createSyncEngine, type SyncEngine } from './engine'
import { localCursorStore, supabaseRemote } from './remote'

/**
 * Quando sincronizzare: all'accesso, poco dopo ogni modifica, al ritorno online, quando l'app
 * torna in primo piano e ogni minuto mentre è aperta. Se fallisce riprova da sola (sempre più
 * di rado). Senza account non fa niente.
 */

export type SyncPhase = 'off' | 'pending' | 'syncing' | 'synced' | 'offline' | 'error'

export interface SyncStatus {
  phase: SyncPhase
  lastSyncAt: string | null
  error: string | null
}

const AFTER_WRITE_MS = 1_500
const EVERY_MS = 60_000
const RETRY_MIN_MS = 15_000
const RETRY_MAX_MS = 5 * 60_000

let status: SyncStatus = { phase: 'off', lastSyncAt: null, error: null }
const listeners = new Set<() => void>()
const setStatus = (patch: Partial<SyncStatus>) => {
  status = { ...status, ...patch }
  listeners.forEach((l) => l())
}

let engine: SyncEngine | null = null
let timer: ReturnType<typeof setTimeout> | null = null
let retryMs = RETRY_MIN_MS
let started = false

const isOffline = () => typeof navigator !== 'undefined' && navigator.onLine === false

function isNetworkError(e: unknown) {
  const msg = String((e as { message?: string })?.message ?? '').toLowerCase()
  return (
    isOffline() || msg.includes('fetch') || msg.includes('network') || msg.includes('load failed')
  )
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
  setStatus({ phase: 'syncing', error: null })
  try {
    await current.sync()
    if (engine !== current) return false // nel frattempo è uscito o ha cambiato account
    retryMs = RETRY_MIN_MS
    setStatus({ phase: 'synced', lastSyncAt: new Date().toISOString(), error: null })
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

async function onAuthChange() {
  const { status: authStatus, user } = auth.getState()
  if (authStatus !== 'signedIn' || !user) {
    engine = null
    if (timer) clearTimeout(timer)
    setStatus({ phase: 'off', error: null })
    return
  }
  if (engine?.userId === user.id) return
  const client = await getSupabase()
  if (!client) return
  engine = createSyncEngine({
    db,
    remote: supabaseRemote(client, user.id),
    userId: user.id,
    cursors: localCursorStore,
    theme: { get: getStoredTheme, applyRemote: applyRemoteTheme },
  })
  retryMs = RETRY_MIN_MS
  schedule(0)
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
    if (document.visibilityState === 'visible' && status.phase !== 'syncing' && !timer) schedule(0)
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
