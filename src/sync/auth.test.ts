import type { SupabaseClient } from '@supabase/supabase-js'
import { createAuthStore } from './auth'
import { authErrorMessage, validateCredentials } from './authErrors'

type Listener = (event: string, session: unknown) => void

const session = (email = 'a@b.it') => ({ user: { id: 'u1', email }, access_token: 't' })

/** Client finto: solo i metodi di `auth` usati dallo store. */
function fakeClient(overrides: Record<string, unknown> = {}) {
  let listener: Listener = () => {}
  const authApi = {
    onAuthStateChange: vi.fn((cb: Listener) => {
      listener = cb
      return { data: { subscription: { unsubscribe() {} } } }
    }),
    getSession: vi.fn(async () => ({ data: { session: null }, error: null })),
    signInWithPassword: vi.fn(async () => ({ data: { session: session() }, error: null })),
    signUp: vi.fn(async () => ({
      data: { user: { id: 'u1', identities: [{}] }, session: null },
      error: null,
    })),
    signOut: vi.fn(async () => ({ error: null })),
    resetPasswordForEmail: vi.fn(async () => ({ data: {}, error: null })),
    updateUser: vi.fn(async () => ({ data: {}, error: null })),
    ...overrides,
  }
  const client = { auth: authApi } as unknown as SupabaseClient
  return { client, authApi, emit: (event: string, s: unknown) => listener(event, s) }
}

describe('createAuthStore', () => {
  it('senza configurazione resta "unconfigured" e le azioni falliscono', async () => {
    const store = createAuthStore(() => null)
    expect(store.getState().status).toBe('unconfigured')
    await store.start()
    const r = await store.signIn('a@b.it', 'password1')
    expect(r.ok).toBe(false)
  })

  it('all’avvio legge la sessione salvata', async () => {
    const f = fakeClient({
      getSession: vi.fn(async () => ({ data: { session: session() }, error: null })),
    })
    const store = createAuthStore(() => Promise.resolve(f.client))
    expect(store.getState().status).toBe('loading')
    await store.start()
    expect(store.getState()).toMatchObject({ status: 'signedIn', user: { email: 'a@b.it' } })
  })

  it('accesso: valida prima, poi entra', async () => {
    const f = fakeClient()
    const store = createAuthStore(() => Promise.resolve(f.client))
    await store.start()
    expect(store.getState().status).toBe('signedOut')

    const bad = await store.signIn('non-una-email', 'x')
    expect(bad).toEqual({ ok: false, error: 'Scrivi un indirizzo email valido.' })
    expect(f.authApi.signInWithPassword).not.toHaveBeenCalled()

    const ok = await store.signIn(' a@b.it ', 'password1')
    expect(ok.ok).toBe(true)
    expect(f.authApi.signInWithPassword).toHaveBeenCalledWith({
      email: 'a@b.it',
      password: 'password1',
    })
    expect(store.getState().status).toBe('signedIn')
  })

  it('accesso con credenziali sbagliate: messaggio in italiano', async () => {
    const f = fakeClient({
      signInWithPassword: vi.fn(async () => ({
        data: { session: null },
        error: { code: 'invalid_credentials', status: 400, message: 'Invalid login credentials' },
      })),
    })
    const store = createAuthStore(() => Promise.resolve(f.client))
    const r = await store.signIn('a@b.it', 'sbagliata')
    expect(r).toEqual({ ok: false, error: 'Email o password non corretti.' })
    expect(store.getState().status).toBe('signedOut')
  })

  it('creazione account: chiede la conferma email, oppure entra subito', async () => {
    const f = fakeClient()
    const store = createAuthStore(() => Promise.resolve(f.client))
    expect((await store.signUp('a@b.it', 'corta')).ok).toBe(false)
    const r = await store.signUp('a@b.it', 'password1')
    expect(r).toMatchObject({ ok: true, needsConfirmation: true })
    expect(store.getState().status).toBe('signedOut')

    const g = fakeClient({
      signUp: vi.fn(async () => ({
        data: { user: { id: 'u1', identities: [{}] }, session: session() },
        error: null,
      })),
    })
    const store2 = createAuthStore(() => Promise.resolve(g.client))
    expect(await store2.signUp('a@b.it', 'password1')).toEqual({ ok: true })
    expect(store2.getState().status).toBe('signedIn')
  })

  it('creazione account con email già registrata', async () => {
    const f = fakeClient({
      signUp: vi.fn(async () => ({
        data: { user: { id: 'u1', identities: [] }, session: null },
        error: null,
      })),
    })
    const store = createAuthStore(() => Promise.resolve(f.client))
    const r = await store.signUp('a@b.it', 'password1')
    expect(r).toEqual({ ok: false, error: 'Esiste già un account con questa email: accedi.' })
  })

  it('link "password dimenticata" e uscita', async () => {
    const f = fakeClient()
    const store = createAuthStore(() => Promise.resolve(f.client))
    await store.start()
    f.emit('PASSWORD_RECOVERY', session())
    expect(store.getState()).toMatchObject({ status: 'signedIn', recovery: true })
    expect((await store.updatePassword('nuovapass1')).ok).toBe(true)
    expect(store.getState().recovery).toBe(false)

    expect((await store.signOut()).ok).toBe(true)
    expect(f.authApi.signOut).toHaveBeenCalledWith({ scope: 'local' })
    expect(store.getState()).toMatchObject({ status: 'signedOut', user: null })
  })

  it('uscita offline: esce comunque da questo dispositivo', async () => {
    const f = fakeClient({
      getSession: vi.fn(async () => ({ data: { session: session() }, error: null })),
      signOut: vi.fn(async () => ({
        error: { name: 'AuthRetryableFetchError', status: 0, message: 'Failed to fetch' },
      })),
    })
    const store = createAuthStore(() => Promise.resolve(f.client))
    await store.start()
    expect(await store.signOut()).toEqual({ ok: true })
    expect(store.getState().status).toBe('signedOut')
  })

  it('avvisa chi ascolta', async () => {
    const f = fakeClient()
    const store = createAuthStore(() => Promise.resolve(f.client))
    const spy = vi.fn()
    const off = store.subscribe(spy)
    await store.start()
    expect(spy).toHaveBeenCalled()
    off()
  })
})

describe('authErrorMessage / validateCredentials', () => {
  it('traduce gli errori noti e ha un messaggio generico', () => {
    expect(authErrorMessage({ code: 'email_not_confirmed' })).toMatch(/confermare/)
    expect(authErrorMessage({ code: 'over_email_send_rate_limit' })).toMatch(/Troppi/)
    expect(authErrorMessage(new TypeError('Failed to fetch'))).toMatch(/Connessione/)
    expect(authErrorMessage({ message: 'boh' })).toBe('Qualcosa è andato storto. Riprova tra poco.')
    expect(authErrorMessage(undefined)).toBe('Qualcosa è andato storto. Riprova tra poco.')
  })

  it('valida email e password', () => {
    expect(validateCredentials('a@b.it', '', 'signIn')).toBe('Scrivi la password.')
    expect(validateCredentials('a@b.it', 'x', 'signIn')).toBeNull()
    expect(validateCredentials('a@b.it', '1234567', 'signUp')).toMatch(/almeno 8/)
    expect(validateCredentials('a@b.it', '12345678', 'signUp')).toBeNull()
  })
})
