import { useSyncExternalStore } from 'react'
import type { Session, SupabaseClient } from '@supabase/supabase-js'
import { authErrorMessage, validateCredentials, validateNewPassword } from './authErrors'
import { getSupabase } from './client'

export interface AuthUser {
  id: string
  email: string
}

export type AuthStatus = 'unconfigured' | 'loading' | 'signedOut' | 'signedIn'

export interface AuthState {
  status: AuthStatus
  user: AuthUser | null
  /** Aperto il link "password dimenticata": va scelta una nuova password. */
  recovery: boolean
}

/** Esito di un'azione: `ok` oppure un messaggio d'errore già tradotto. */
export type AuthResult =
  { ok: true; message?: string; needsConfirmation?: boolean } | { ok: false; error: string }

const fail = (error: unknown): AuthResult => ({ ok: false, error: authErrorMessage(error) })

const userOf = (session: Session | null): AuthUser | null =>
  session?.user ? { id: session.user.id, email: session.user.email ?? '' } : null

/** Pagina su cui tornano i link delle email (conferma account, nuova password). */
export const authRedirectUrl = () =>
  typeof window === 'undefined' ? undefined : `${window.location.origin}/impostazioni?tab=account`

/**
 * Stato dell'account. Separato dal client per poterlo provare nei test con un client finto.
 * `getClient` restituisce `null` se il database online non è configurato.
 */
export function createAuthStore(getClient: () => Promise<SupabaseClient> | null) {
  let state: AuthState = {
    status: getClient() ? 'loading' : 'unconfigured',
    user: null,
    recovery: false,
  }
  const listeners = new Set<() => void>()
  const beforeSignOut = new Set<() => Promise<void>>()
  let started: Promise<void> | null = null

  const set = (patch: Partial<AuthState>) => {
    state = { ...state, ...patch }
    listeners.forEach((l) => l())
  }

  const apply = (session: Session | null) =>
    set({ status: session ? 'signedIn' : 'signedOut', user: userOf(session) })

  /** Avvia l'ascolto della sessione (una volta sola). Offline la sessione salvata resta valida. */
  function start(): Promise<void> {
    started ??= (async () => {
      const p = getClient()
      if (!p) return
      try {
        const client = await p
        client.auth.onAuthStateChange((event, session) => {
          if (event === 'PASSWORD_RECOVERY') set({ recovery: true })
          if (event === 'SIGNED_OUT') set({ recovery: false })
          apply(session)
        })
        const { data } = await client.auth.getSession()
        apply(data.session)
      } catch {
        // libreria non scaricata (offline al primo avvio): si riproverà al prossimo avvio
        set({ status: 'signedOut', user: null })
        started = null
      }
    })()
    return started
  }

  async function withClient(fn: (c: SupabaseClient) => Promise<AuthResult>): Promise<AuthResult> {
    const p = getClient()
    if (!p) return { ok: false, error: 'Il database online non è configurato.' }
    try {
      await start()
      return await fn(await p)
    } catch (e) {
      return fail(e)
    }
  }

  return {
    getState: () => state,
    subscribe(listener: () => void) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    start,

    signIn: (email: string, password: string) => {
      const invalid = validateCredentials(email, password, 'signIn')
      if (invalid) return Promise.resolve<AuthResult>({ ok: false, error: invalid })
      return withClient(async (c) => {
        const { data, error } = await c.auth.signInWithPassword({ email: email.trim(), password })
        if (error) return fail(error)
        apply(data.session)
        return { ok: true }
      })
    },

    signUp: (email: string, password: string) => {
      const invalid = validateCredentials(email, password, 'signUp')
      if (invalid) return Promise.resolve<AuthResult>({ ok: false, error: invalid })
      return withClient(async (c) => {
        const { data, error } = await c.auth.signUp({
          email: email.trim(),
          password,
          options: { emailRedirectTo: authRedirectUrl() },
        })
        if (error) return fail(error)
        // con la conferma email attiva Supabase non dice se l'email esiste già: restituisce un
        // utente senza identità (per non rivelare chi è registrato)
        if (data.user && data.user.identities?.length === 0)
          return fail({ code: 'user_already_exists' })
        if (data.session) {
          apply(data.session)
          return { ok: true }
        }
        return {
          ok: true,
          needsConfirmation: true,
          message: `Ti abbiamo mandato un’email a ${email.trim()}: apri il link per confermare, poi accedi qui.`,
        }
      })
    },

    /**
     * Esce solo da questo dispositivo; i dati locali restano. Con `scope: 'local'` la sessione
     * locale si cancella prima di avvisare il server, quindi si esce anche offline.
     */
    /**
     * Da fare prima di uscire, finché la sessione è ancora valida (es. cancellare l'iscrizione alle
     * notifiche push). Non blocca l'uscita: dopo 3 secondi (o offline) si esce comunque.
     */
    onBeforeSignOut(fn: () => Promise<void>) {
      beforeSignOut.add(fn)
      return () => {
        beforeSignOut.delete(fn)
      }
    },

    signOut: () =>
      withClient(async (c) => {
        let timer: ReturnType<typeof setTimeout> | undefined
        await Promise.race([
          Promise.allSettled([...beforeSignOut].map((fn) => fn())),
          new Promise((resolve) => (timer = setTimeout(resolve, 3_000))),
        ])
        clearTimeout(timer)
        await c.auth.signOut({ scope: 'local' })
        set({ status: 'signedOut', user: null, recovery: false })
        return { ok: true }
      }),

    resetPassword: (email: string) => {
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()))
        return Promise.resolve<AuthResult>({
          ok: false,
          error: 'Scrivi la tua email qui sopra, poi tocca di nuovo «Password dimenticata?».',
        })
      return withClient(async (c) => {
        const { error } = await c.auth.resetPasswordForEmail(email.trim(), {
          redirectTo: authRedirectUrl(),
        })
        if (error) return fail(error)
        return {
          ok: true,
          message: `Se esiste un account con ${email.trim()}, riceverai un’email con il link per scegliere una nuova password.`,
        }
      })
    },

    updatePassword: (password: string) => {
      const invalid = validateNewPassword(password)
      if (invalid) return Promise.resolve<AuthResult>({ ok: false, error: invalid })
      return withClient(async (c) => {
        const { error } = await c.auth.updateUser({ password })
        if (error) return fail(error)
        set({ recovery: false })
        return { ok: true, message: 'Password aggiornata.' }
      })
    },

    cancelRecovery: () => set({ recovery: false }),
  }
}

export type AuthStore = ReturnType<typeof createAuthStore>

export const auth = createAuthStore(getSupabase)

export function useAuth(): AuthState {
  return useSyncExternalStore(auth.subscribe, auth.getState, auth.getState)
}
