import { describe, expect, it, vi } from 'vitest'
import type { SupabaseClient } from '@supabase/supabase-js'
import { createPushStore, type PushDeps } from './push'

const KEY_A =
  'BAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA'
const KEY_B =
  'BBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBB'

function b64urlToBuffer(s: string) {
  const pad = '='.repeat((4 - (s.length % 4)) % 4)
  const raw = atob((s + pad).replace(/-/g, '+').replace(/_/g, '/'))
  return Uint8Array.from(raw, (c) => c.charCodeAt(0)).buffer
}

function world(opts: { pushManager?: boolean } = {}) {
  let n = 0
  let current: PushSubscription | null = null
  const unsubscribed: string[] = []
  const makeSub = (key: string) => {
    const endpoint = `https://push.example/sub-${++n}`
    const sub = {
      endpoint,
      options: { applicationServerKey: b64urlToBuffer(key), userVisibleOnly: true },
      toJSON: () => ({ endpoint, keys: { p256dh: `p256dh-${n}`, auth: `auth-${n}` } }),
      unsubscribe: async () => {
        unsubscribed.push(endpoint)
        if (current?.endpoint === endpoint) current = null
        return true
      },
    } as unknown as PushSubscription
    return sub
  }
  const pushManager = {
    getSubscription: vi.fn(async () => current),
    subscribe: vi.fn(async (o: PushSubscriptionOptionsInit) => {
      const bytes = new Uint8Array(o.applicationServerKey as Uint8Array)
      let bin = ''
      for (const b of bytes) bin += String.fromCharCode(b)
      current = makeSub(btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''))
      return current
    }),
  }
  const reg = (opts.pushManager === false
    ? {}
    : { pushManager }) as unknown as ServiceWorkerRegistration

  const rpcCalls: { fn: string; args: Record<string, unknown> }[] = []
  const deleted: string[] = []
  let rpcError: { message: string } | null = null
  const client = {
    auth: { getSession: async () => ({ data: { session: { access_token: 'tok' } } }) },
    rpc: async (fn: string, args: Record<string, unknown>) => {
      rpcCalls.push({ fn, args })
      return { error: rpcError }
    },
    from: () => ({
      delete: () => ({
        eq: async (_col: string, value: string) => {
          deleted.push(value)
          return { error: null }
        },
      }),
    }),
  } as unknown as SupabaseClient

  let serverKey = KEY_A
  let fnResponse: (init: RequestInit) => Response | Promise<Response> = (init) =>
    init.method === 'GET'
      ? new Response(JSON.stringify({ publicKey: serverKey }), { status: 200 })
      : new Response(JSON.stringify({ ok: true }), { status: 200 })
  const fetchCalls: RequestInit[] = []

  const storage = new Map<string, string>()
  let now = 1_000_000
  const deps: PushDeps = {
    getClient: () => Promise.resolve(client),
    functionUrl: 'https://proj.supabase.co/functions/v1/checkin-push',
    apiKey: 'anon',
    getRegistration: async () => reg,
    storage: {
      getItem: (k) => storage.get(k) ?? null,
      setItem: (k, v) => void storage.set(k, v),
      removeItem: (k) => void storage.delete(k),
    },
    fetch: (async (_url: string, init: RequestInit) => {
      fetchCalls.push(init)
      return fnResponse(init)
    }) as typeof fetch,
    timeZone: () => 'Europe/Rome',
    origin: () => 'https://urlife.example',
    now: () => now,
  }
  return {
    store: createPushStore(deps),
    pushManager,
    unsubscribed,
    rpcCalls,
    deleted,
    fetchCalls,
    storage,
    current: () => current,
    setServerKey: (k: string) => (serverKey = k),
    setFn: (f: typeof fnResponse) => (fnResponse = f),
    setRpcError: (e: { message: string } | null) => (rpcError = e),
    advance: (ms: number) => (now += ms),
  }
}

const ON = { userId: 'u1', enabled: true }

describe('iscrizione Web Push', () => {
  it('con account e notifica attiva iscrive il dispositivo e lo salva sul server', async () => {
    const w = world()
    await w.store.sync(ON)
    expect(w.store.getState().phase).toBe('active')
    expect(w.pushManager.subscribe).toHaveBeenCalledTimes(1)
    expect(w.rpcCalls).toEqual([
      {
        fn: 'urlife_push_register',
        args: {
          p_endpoint: 'https://push.example/sub-1',
          p_p256dh: 'p256dh-1',
          p_auth: 'auth-1',
          p_time_zone: 'Europe/Rome',
          p_origin: 'https://urlife.example',
        },
      },
    ])
    // la chiave si chiede con il token dell'utente
    expect(new Headers(w.fetchCalls[0].headers).get('authorization')).toBe('Bearer tok')

    // al prossimo avvio non chiede e non riscrive niente (stesso dispositivo, account, fuso)
    await w.store.sync({ ...ON })
    expect(w.pushManager.subscribe).toHaveBeenCalledTimes(1)
    expect(w.rpcCalls).toHaveLength(1)
    expect(w.fetchCalls).toHaveLength(1)
    // il giorno dopo ricontrolla la chiave, ma non riscrive
    w.advance(25 * 3_600_000)
    await w.store.sync({ ...ON })
    expect(w.fetchCalls).toHaveLength(2)
    expect(w.rpcCalls).toHaveLength(1)
    // dopo una settimana riconferma
    w.advance(8 * 24 * 3_600_000)
    await w.store.sync({ ...ON })
    expect(w.rpcCalls).toHaveLength(2)
  })

  it('chiave del server cambiata: rifà l’iscrizione', async () => {
    const w = world()
    await w.store.sync(ON)
    w.setServerKey(KEY_B)
    w.advance(25 * 3_600_000) // se ne accorge al controllo giornaliero
    await w.store.sync({ ...ON })
    expect(w.unsubscribed).toEqual(['https://push.example/sub-1'])
    expect(w.current()?.endpoint).toBe('https://push.example/sub-2')
    expect(w.rpcCalls.at(-1)?.args.p_endpoint).toBe('https://push.example/sub-2')
  })

  it('spegnendo la notifica cancella l’iscrizione (server e browser)', async () => {
    const w = world()
    await w.store.sync(ON)
    await w.store.sync({ userId: 'u1', enabled: false })
    expect(w.store.getState().phase).toBe('off')
    expect(w.deleted).toEqual(['https://push.example/sub-1'])
    expect(w.unsubscribed).toEqual(['https://push.example/sub-1'])
    expect(w.storage.size).toBe(0)
  })

  it('uscendo dall’account cancella l’iscrizione', async () => {
    const w = world()
    await w.store.sync(ON)
    await w.store.signOut()
    expect(w.deleted).toEqual(['https://push.example/sub-1'])
    expect(w.store.getState().phase).toBe('off')
  })

  it('spiega cosa manca: funzione, script SQL, rete, browser', async () => {
    const missing = world()
    missing.setFn(
      () =>
        new Response(JSON.stringify({ code: 'NOT_FOUND', message: 'not found' }), { status: 404 }),
    )
    await missing.store.sync(ON)
    expect(missing.store.getState().phase).toBe('server-missing')
    expect(missing.pushManager.subscribe).not.toHaveBeenCalled()

    const noSql = world()
    noSql.setFn(
      () =>
        new Response(
          JSON.stringify({
            error: 'server_error',
            message: 'database 404: relation "public.push_config" does not exist',
          }),
          { status: 500 },
        ),
    )
    await noSql.store.sync(ON)
    expect(noSql.store.getState().phase).toBe('sql-missing')

    const noRpc = world()
    noRpc.setRpcError({ message: 'Could not find the function public.urlife_push_register' })
    await noRpc.store.sync(ON)
    expect(noRpc.store.getState().phase).toBe('sql-missing')

    const offline = world()
    offline.setFn(() => {
      throw new TypeError('Failed to fetch')
    })
    await offline.store.sync(ON)
    expect(offline.store.getState().phase).toBe('offline')

    const old = world({ pushManager: false })
    await old.store.sync(ON)
    expect(old.store.getState().phase).toBe('unsupported')
  })

  it('ricontrolla al ritorno in primo piano senza richieste inutili', async () => {
    const w = world()
    await w.store.retry() // stato dell'account non ancora noto: niente
    expect(w.fetchCalls).toHaveLength(0)
    await w.store.sync(ON)
    await w.store.retry()
    expect(w.fetchCalls).toHaveLength(1)
    w.advance(3_600_000)
    await w.store.retry() // un'ora dopo ricontrolla, ma solo in locale
    expect(w.fetchCalls).toHaveLength(1)
    w.advance(24 * 3_600_000)
    await w.store.retry()
    expect(w.fetchCalls).toHaveLength(2)
  })

  it('prova dal server: manda l’endpoint con il token; se è scaduta la rifà', async () => {
    const w = world()
    expect(await w.store.sendTest()).toEqual({
      ok: false,
      error: 'Questo dispositivo non è iscritto.',
    })
    await w.store.sync(ON)
    expect(await w.store.sendTest()).toEqual({ ok: true })
    const post = w.fetchCalls.at(-1)!
    expect(JSON.parse(String(post.body))).toEqual({
      action: 'test',
      endpoint: 'https://push.example/sub-1',
    })
    w.setFn((init) =>
      init.method === 'GET'
        ? new Response(JSON.stringify({ publicKey: KEY_A }), { status: 200 })
        : new Response(JSON.stringify({ error: 'gone' }), { status: 410 }),
    )
    const r = await w.store.sendTest()
    expect(r.ok).toBe(false)
    await vi.waitFor(() => expect(w.rpcCalls).toHaveLength(2))
  })
})
