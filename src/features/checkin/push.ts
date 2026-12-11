/**
 * Notifica del check-in ad app chiusa (Web Push, Blocco 27).
 *
 * Con un account collegato e la notifica attiva, questo dispositivo si iscrive al servizio push
 * del browser con la chiave pubblica del server (Edge Function `checkin-push`) e salva
 * l'iscrizione su Supabase (`urlife_push_register`, con il fuso orario). All'orario è il server a
 * mandare il push, anche ad app chiusa (iPhone con l'app nella schermata Home compreso).
 * Spegnendo la notifica o uscendo dall'account l'iscrizione si cancella.
 *
 * Senza account, o se il server non è installato, restano le notifiche "locali" di prima.
 */
import { useSyncExternalStore } from 'react'
import type { SupabaseClient } from '@supabase/supabase-js'
import { getSupabase } from '@/sync/client'
import { isSyncConfigured, SUPABASE_KEY, SUPABASE_URL } from '@/sync/config'

export const PUSH_FUNCTION = 'checkin-push'
const STORE_KEY = 'urlife.push'
/** Ogni quanto riconfermare l'iscrizione al server anche se non è cambiato niente. */
const REFRESH_MS = 7 * 24 * 3_600_000
/** Ogni quanto richiedere la chiave del server (se cambia, l'iscrizione va rifatta). */
const KEY_CHECK_MS = 24 * 3_600_000

export type PushPhase =
  /** Non richiesta (notifica spenta, nessun account, sync non configurata). */
  | 'off'
  | 'connecting'
  | 'active'
  /** Il browser non ha Web Push (o manca il service worker, es. `npm run dev`). */
  | 'unsupported'
  /** La funzione `checkin-push` non è pubblicata su Supabase. */
  | 'server-missing'
  /** Manca lo script `supabase/push.sql`. */
  | 'sql-missing'
  | 'offline'
  | 'error'

export interface PushState {
  phase: PushPhase
  error: string | null
}

export interface Desired {
  userId: string | null
  /** Notifica del check-in attiva e permesso del browser concesso. */
  enabled: boolean
}

/** Cosa sa il server di questo dispositivo (per non riscrivere a ogni avvio). */
interface Stored {
  endpoint: string
  userId: string
  key: string
  timeZone: string
  /** Ultima registrazione sul server. */
  at: number
  /** Ultimo controllo della chiave del server. */
  checkedAt?: number
}

export interface PushDeps {
  getClient: () => Promise<SupabaseClient> | null
  functionUrl: string
  apiKey: string
  getRegistration: () => Promise<ServiceWorkerRegistration | undefined>
  storage: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>
  fetch: typeof fetch
  timeZone: () => string
  origin: () => string
  now: () => number
}

class PushError extends Error {
  constructor(
    readonly phase: PushPhase,
    message = '',
  ) {
    super(message || phase)
  }
}

const b64url = (buf: ArrayBuffer | null | undefined) => {
  if (!buf) return ''
  let bin = ''
  for (const b of new Uint8Array(buf)) bin += String.fromCharCode(b)
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

function b64urlToBytes(s: string) {
  const pad = '='.repeat((4 - (s.length % 4)) % 4)
  const raw = atob((s + pad).replace(/-/g, '+').replace(/_/g, '/'))
  return Uint8Array.from(raw, (ch) => ch.charCodeAt(0))
}

const isNetworkError = (e: unknown) =>
  (typeof navigator !== 'undefined' && navigator.onLine === false) ||
  /fetch|network|load failed/i.test(String((e as Error)?.message ?? ''))

export function createPushStore(deps: PushDeps) {
  let state: PushState = { phase: 'off', error: null }
  const listeners = new Set<() => void>()
  const set = (patch: Partial<PushState>) => {
    state = { ...state, ...patch }
    listeners.forEach((l) => l())
  }

  const readStored = (): Stored | null => {
    try {
      return JSON.parse(deps.storage.getItem(STORE_KEY) ?? 'null') as Stored | null
    } catch {
      return null
    }
  }
  const writeStored = (s: Stored | null) =>
    s ? deps.storage.setItem(STORE_KEY, JSON.stringify(s)) : deps.storage.removeItem(STORE_KEY)

  async function accessToken(client: SupabaseClient) {
    const { data } = await client.auth.getSession()
    return data.session?.access_token ?? null
  }

  async function callFunction(init: RequestInit, token: string | null) {
    let res: Response
    try {
      res = await deps.fetch(deps.functionUrl, {
        ...init,
        headers: {
          apikey: deps.apiKey,
          Authorization: `Bearer ${token ?? deps.apiKey}`,
          'Content-Type': 'application/json',
          ...(init.headers as Record<string, string> | undefined),
        },
      })
    } catch (e) {
      throw new PushError(isNetworkError(e) ? 'offline' : 'server-missing')
    }
    const body = (await res.json().catch(() => ({}))) as Record<string, unknown>
    if (res.status === 404 && !body.error) throw new PushError('server-missing')
    if (res.status === 500 && /push_config|urlife_push/.test(String(body.message ?? '')))
      throw new PushError('sql-missing')
    return { res, body }
  }

  async function serverKey(token: string | null) {
    const { res, body } = await callFunction({ method: 'GET' }, token)
    if (!res.ok || typeof body.publicKey !== 'string')
      throw new PushError(
        res.status === 404 ? 'server-missing' : 'error',
        String(body.message ?? ''),
      )
    return body.publicKey
  }

  async function registration() {
    const reg = await deps.getRegistration()
    if (!reg || !('pushManager' in reg)) throw new PushError('unsupported')
    return reg
  }

  /** Iscrive il dispositivo (o controlla che l'iscrizione sia ancora quella giusta). */
  async function connect(userId: string) {
    const p = deps.getClient()
    if (!p) throw new PushError('off')
    const client = await p
    const reg = await registration()
    const timeZone = deps.timeZone()
    const prev = readStored()
    let sub = await reg.pushManager.getSubscription()

    // via rapida (a ogni apertura dell'app): niente è cambiato e il controllo è recente
    if (
      sub &&
      prev &&
      prev.endpoint === sub.endpoint &&
      prev.userId === userId &&
      prev.timeZone === timeZone &&
      b64url(sub.options.applicationServerKey) === prev.key &&
      deps.now() - (prev.checkedAt ?? prev.at) < KEY_CHECK_MS &&
      deps.now() - prev.at < REFRESH_MS
    )
      return

    const key = await serverKey(await accessToken(client))
    // chiave del server cambiata (es. funzione reinstallata): la vecchia iscrizione non vale più
    if (sub && b64url(sub.options.applicationServerKey) !== key) {
      await sub.unsubscribe().catch(() => false)
      sub = null
    }
    sub ??= await reg.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: b64urlToBytes(key),
    })

    const json = sub.toJSON()
    if (
      prev &&
      prev.endpoint === sub.endpoint &&
      prev.userId === userId &&
      prev.key === key &&
      prev.timeZone === timeZone &&
      deps.now() - prev.at < REFRESH_MS
    ) {
      writeStored({ ...prev, checkedAt: deps.now() })
      return
    }

    const { error } = await client.rpc('urlife_push_register', {
      p_endpoint: sub.endpoint,
      p_p256dh: json.keys?.p256dh ?? '',
      p_auth: json.keys?.auth ?? '',
      p_time_zone: timeZone,
      p_origin: deps.origin(),
    })
    if (error) {
      const msg = String(error.message ?? '')
      if (/urlife_push_register|schema cache|does not exist/i.test(msg))
        throw new PushError('sql-missing')
      throw error
    }
    writeStored({
      endpoint: sub.endpoint,
      userId,
      key,
      timeZone,
      at: deps.now(),
      checkedAt: deps.now(),
    })
  }

  /** Cancella l'iscrizione dal server e dal browser (anche offline: il browser la revoca e il
   * server la toglie al primo invio fallito). */
  async function disconnect() {
    const prev = readStored()
    const p = deps.getClient()
    if (prev && p) {
      try {
        const client = await p
        await client.from('push_subscriptions').delete().eq('endpoint', prev.endpoint)
      } catch {
        // offline: ci pensa il server
      }
    }
    try {
      const reg = await deps.getRegistration()
      const sub = await reg?.pushManager?.getSubscription()
      await sub?.unsubscribe()
    } catch {
      // niente iscrizione
    }
    writeStored(null)
  }

  let desired: Desired = { userId: null, enabled: false }
  let initialized = false
  let lastOkAt = 0
  let running: Promise<void> | null = null
  let again = false

  async function apply() {
    const want = desired
    if (!want.enabled || !want.userId) {
      const hadSub = !!readStored()
      if (hadSub) await disconnect()
      set({ phase: 'off', error: null })
      return
    }
    if (state.phase !== 'active') set({ phase: 'connecting', error: null })
    try {
      await connect(want.userId)
      lastOkAt = deps.now()
      set({ phase: 'active', error: null })
    } catch (e) {
      if (e instanceof PushError)
        set({ phase: e.phase, error: e.phase === 'error' ? e.message : null })
      else if (isNetworkError(e)) set({ phase: 'offline', error: null })
      else set({ phase: 'error', error: String((e as Error)?.message ?? e) })
    }
  }

  /** Allinea l'iscrizione a quello che serve adesso (una richiesta alla volta). */
  function sync(next: Desired): Promise<void> {
    desired = next
    initialized = true
    if (running) {
      again = true
      return running
    }
    running = (async () => {
      do {
        again = false
        await apply()
      } while (again)
    })().finally(() => {
      running = null
    })
    return running
  }

  return {
    getState: () => state,
    subscribe(listener: () => void) {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
    sync,
    /**
     * Ricontrolla con le stesse condizioni (tornati online, app di nuovo in primo piano): subito se
     * qualcosa non va, altrimenti al massimo una volta l'ora.
     */
    /** Riprova subito (pulsante «Riprova»), con le condizioni attuali. */
    refresh: () => (initialized ? sync(desired) : Promise.resolve()),
    retry() {
      if (!initialized) return Promise.resolve() // stato dell'account non ancora noto
      if (state.phase === 'active' && deps.now() - lastOkAt < 3_600_000) return Promise.resolve()
      return sync(desired)
    },
    /** Prima di uscire dall'account: il server non deve più mandare push a questo dispositivo. */
    async signOut() {
      desired = { userId: null, enabled: false }
      await running
      if (readStored()) await disconnect()
      set({ phase: 'off', error: null })
    },
    /** Push di prova mandato dal server a questo dispositivo. */
    async sendTest(): Promise<{ ok: true } | { ok: false; error: string }> {
      const prev = readStored()
      const p = deps.getClient()
      if (!prev || !p) return { ok: false, error: 'Questo dispositivo non è iscritto.' }
      try {
        const token = await accessToken(await p)
        const { res } = await callFunction(
          { method: 'POST', body: JSON.stringify({ action: 'test', endpoint: prev.endpoint }) },
          token,
        )
        if (res.ok) return { ok: true }
        if (res.status === 404 || res.status === 410) {
          writeStored(null)
          void sync(desired) // iscrizione persa: si rifà
          return { ok: false, error: 'L’iscrizione era scaduta: l’ho rifatta, riprova.' }
        }
        return { ok: false, error: `Il server non è riuscito a mandarla (${res.status}).` }
      } catch (e) {
        return {
          ok: false,
          error:
            e instanceof PushError && e.phase === 'offline'
              ? 'Sei offline.'
              : 'Il server delle notifiche non risponde.',
        }
      }
    },
  }
}

export type PushStore = ReturnType<typeof createPushStore>

export const pushStore = createPushStore({
  getClient: getSupabase,
  functionUrl: `${SUPABASE_URL.replace(/\/+$/, '')}/functions/v1/${PUSH_FUNCTION}`,
  apiKey: SUPABASE_KEY,
  getRegistration: async () => {
    if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return undefined
    if (typeof window !== 'undefined' && !('PushManager' in window)) return undefined
    return navigator.serviceWorker.getRegistration().catch(() => undefined)
  },
  storage: {
    getItem: (k) => localStorage.getItem(k),
    setItem: (k, v) => localStorage.setItem(k, v),
    removeItem: (k) => localStorage.removeItem(k),
  },
  fetch: (...args) => fetch(...args),
  timeZone: () => Intl.DateTimeFormat().resolvedOptions().timeZone || 'Europe/Rome',
  origin: () => window.location.origin,
  now: () => Date.now(),
})

/** Web Push possibile su questo sito (database online configurato). */
export const pushConfigured = isSyncConfigured

export function usePushState(): PushState {
  return useSyncExternalStore(pushStore.subscribe, pushStore.getState, pushStore.getState)
}
