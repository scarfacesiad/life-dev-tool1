// @vitest-environment node
import { describe, expect, it } from 'vitest'
import {
  CHECKIN_NOTIFICATION,
  CHECKIN_NOTIFICATION_TAG,
  NOTIFY_WINDOW_HOURS,
  b64urlDecode,
  b64urlEncode,
  checkinUrl,
  createHandler,
  dayToNotify,
  encryptPayload,
  generateVapidKeys,
  vapidJwt,
  type DueInput,
} from '../functions/checkin-push/index'
import * as app from '../../src/features/checkin/notifyLogic'

type Bytes = Uint8Array<ArrayBuffer>
const enc = (s: string) => new Uint8Array(new TextEncoder().encode(s)) as Bytes

async function hkdf(salt: Bytes, ikm: Bytes, info: Bytes, length: number) {
  const key = await crypto.subtle.importKey('raw', ikm, 'HKDF', false, ['deriveBits'])
  return new Uint8Array(
    await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt, info }, key, length * 8),
  ) as Bytes
}

/** Il "browser": decifra il corpo aes128gcm con le proprie chiavi. */
async function decrypt(body: Bytes, uaPrivate: CryptoKey, uaPublic: Bytes, auth: Bytes) {
  const salt = body.slice(0, 16)
  const rs = new DataView(body.buffer, body.byteOffset).getUint32(16)
  expect(rs).toBe(4096)
  const idlen = body[20]
  const keyid = body.slice(21, 21 + idlen)
  const cipher = body.slice(21 + idlen)
  const asKey = await crypto.subtle.importKey(
    'raw',
    keyid,
    { name: 'ECDH', namedCurve: 'P-256' },
    false,
    [],
  )
  const shared = new Uint8Array(
    await crypto.subtle.deriveBits({ name: 'ECDH', public: asKey }, uaPrivate, 256),
  ) as Bytes
  const info = new Uint8Array([...enc('WebPush: info\0'), ...uaPublic, ...keyid]) as Bytes
  const ikm = await hkdf(auth, shared, info, 32)
  const cek = await hkdf(salt, ikm, enc('Content-Encoding: aes128gcm\0'), 16)
  const nonce = await hkdf(salt, ikm, enc('Content-Encoding: nonce\0'), 12)
  const key = await crypto.subtle.importKey('raw', cek, 'AES-GCM', false, ['decrypt'])
  const plain = new Uint8Array(
    await crypto.subtle.decrypt({ name: 'AES-GCM', iv: nonce, tagLength: 128 }, key, cipher),
  )
  let end = plain.length - 1
  while (plain[end] === 0) end--
  expect(plain[end]).toBe(2) // delimitatore dell'ultimo record
  return new TextDecoder().decode(plain.slice(0, end))
}

async function browserKeys() {
  const pair = (await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, [
    'deriveBits',
  ])) as CryptoKeyPair
  const pub = new Uint8Array(await crypto.subtle.exportKey('raw', pair.publicKey)) as Bytes
  const auth = crypto.getRandomValues(new Uint8Array(16)) as Bytes
  return { pair, pub, auth, p256dh: b64urlEncode(pub), authB64: b64urlEncode(auth) }
}

describe('cifratura Web Push (RFC 8291)', () => {
  it('riproduce il vettore di prova dell’RFC 8291 (appendice A)', async () => {
    const asPublic = b64urlDecode(
      'BP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A8',
    )
    const body = await encryptPayload(
      enc('When I grow up, I want to be a watermelon'),
      'BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4',
      'BTBZMqHH6r4Tts7J_aSIgg',
      {
        salt: b64urlDecode('DGv6ra1nlYgDCS1FRnbzlw'),
        senderPublic: asPublic,
        senderPrivateJwk: {
          kty: 'EC',
          crv: 'P-256',
          d: 'yfWPiYE-n46HLnH0KqZOF1fJJU3MYrct3AELtAQ-oRw',
          x: b64urlEncode(asPublic.slice(1, 33)),
          y: b64urlEncode(asPublic.slice(33, 65)),
        },
      },
    )
    expect(b64urlEncode(body)).toBe(
      'DGv6ra1nlYgDCS1FRnbzlwAAEABBBP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A_yl95bQpu6cVPTpK4Mqgkf1CXztLVBSt2Ks3oZwbuwXPXLWyouBWLVWGNWQexSgSxsj_Qulcy4a-fN',
    )
  })

  it('il browser decifra il messaggio (chiavi e sale casuali)', async () => {
    const b = await browserKeys()
    const msg = JSON.stringify({ title: 'È ora 🌙', body: 'ciao' })
    const body = await encryptPayload(enc(msg), b.p256dh, b.authB64)
    expect(await decrypt(body, b.pair.privateKey, b.pub, b.auth)).toBe(msg)
    // ogni invio ha sale e chiave effimera nuovi
    const again = await encryptPayload(enc(msg), b.p256dh, b.authB64)
    expect(b64urlEncode(again)).not.toBe(b64urlEncode(body))
  })
})

describe('VAPID (RFC 8292)', () => {
  it('genera chiavi e firma un JWT verificabile con la chiave pubblica', async () => {
    const keys = await generateVapidKeys()
    expect(b64urlDecode(keys.publicKey)).toHaveLength(65)
    const now = new Date('2026-12-10T20:00:00Z')
    const jwt = await vapidJwt(
      'https://web.push.apple.com',
      'https://urlife.example',
      keys.privateJwk,
      now,
    )
    const [h, p, s] = jwt.split('.')
    expect(JSON.parse(new TextDecoder().decode(b64urlDecode(h)))).toEqual({
      typ: 'JWT',
      alg: 'ES256',
    })
    expect(JSON.parse(new TextDecoder().decode(b64urlDecode(p)))).toEqual({
      aud: 'https://web.push.apple.com',
      exp: now.getTime() / 1000 + 12 * 3600,
      sub: 'https://urlife.example',
    })
    const pub = await crypto.subtle.importKey(
      'raw',
      b64urlDecode(keys.publicKey),
      { name: 'ECDSA', namedCurve: 'P-256' },
      false,
      ['verify'],
    )
    const ok = await crypto.subtle.verify(
      { name: 'ECDSA', hash: 'SHA-256' },
      pub,
      b64urlDecode(s),
      enc(`${h}.${p}`),
    )
    expect(ok).toBe(true)
  })
})

describe('quando mandare il push', () => {
  const base: DueInput = {
    checkin: { notificationsEnabled: true, time: '21:00' },
    general: { dayEndHour: 4 },
    time_zone: 'Europe/Rome',
    last_sent_day: null,
    done_days: [],
  }
  const at = (iso: string) => new Date(iso)

  it('usa gli stessi testi e la stessa finestra dell’app', () => {
    expect(CHECKIN_NOTIFICATION).toEqual(app.CHECKIN_NOTIFICATION)
    expect(CHECKIN_NOTIFICATION_TAG).toBe(app.CHECKIN_NOTIFICATION_TAG)
    expect(NOTIFY_WINDOW_HOURS).toBe(app.NOTIFY_WINDOW_HOURS)
    expect(checkinUrl('2026-12-10')).toBe(app.checkinUrl('2026-12-10'))
  })

  it('dalle 21:00 ora italiana (inverno e estate) per 3 ore', () => {
    expect(dayToNotify(base, at('2026-12-10T19:59:00Z'))).toBeNull() // 20:59
    expect(dayToNotify(base, at('2026-12-10T20:00:00Z'))).toBe('2026-12-10') // 21:00
    expect(dayToNotify(base, at('2026-12-10T22:59:00Z'))).toBe('2026-12-10') // 23:59
    expect(dayToNotify(base, at('2026-12-10T23:00:00Z'))).toBeNull() // 00:00, finestra finita
    expect(dayToNotify(base, at('2026-07-10T18:59:00Z'))).toBeNull() // 20:59 (ora legale)
    expect(dayToNotify(base, at('2026-07-10T19:05:00Z'))).toBe('2026-07-10')
  })

  it('nel fuso del dispositivo', () => {
    const ny = { ...base, time_zone: 'America/New_York' }
    expect(dayToNotify(ny, at('2026-12-10T20:00:00Z'))).toBeNull() // 15:00 a New York
    expect(dayToNotify(ny, at('2026-12-11T02:00:00Z'))).toBe('2026-12-10') // 21:00
    // fuso non valido → ora italiana
    expect(dayToNotify({ ...base, time_zone: 'Marte/Base' }, at('2026-12-10T20:00:00Z'))).toBe(
      '2026-12-10',
    )
  })

  it('orario dopo mezzanotte (prima della fine giornata) = notte successiva', () => {
    const late = { ...base, checkin: { notificationsEnabled: true, time: '01:30' } }
    expect(dayToNotify(late, at('2026-12-10T23:00:00Z'))).toBeNull() // 00:00 dell'11
    expect(dayToNotify(late, at('2026-12-11T00:30:00Z'))).toBe('2026-12-10') // 01:30 dell'11
  })

  it('niente push se spento, già mandato oggi o check-in fatto', () => {
    const t = at('2026-12-10T20:10:00Z')
    expect(
      dayToNotify({ ...base, checkin: { ...base.checkin, notificationsEnabled: false } }, t),
    ).toBeNull()
    expect(dayToNotify({ ...base, last_sent_day: '2026-12-10' }, t)).toBeNull()
    expect(dayToNotify({ ...base, done_days: ['2026-12-10'] }, t)).toBeNull()
    expect(
      dayToNotify({ ...base, last_sent_day: '2026-12-09', done_days: ['2026-12-09'] }, t),
    ).toBe('2026-12-10')
  })

  it('impostazioni mancanti → valori di default dell’app', () => {
    expect(
      dayToNotify(
        { ...base, checkin: { notificationsEnabled: true }, general: null, time_zone: null },
        at('2026-12-10T20:00:00Z'),
      ),
    ).toBe('2026-12-10')
  })
})

// ----- server con database e servizio push simulati -----

interface FakeSub {
  endpoint: string
  user_id: string
  p256dh: string
  auth: string
  origin: string | null
  last_sent_day: string | null
  failures: number
}

async function fakeWorld() {
  const config = new Map<string, string>([['cron_secret', 'segreto']])
  const subs = new Map<string, FakeSub>()
  const settings = new Map<string, Record<string, unknown>>()
  const done = new Map<string, string[]>()
  const pushes: { endpoint: string; headers: Record<string, string>; body: Bytes }[] = []
  const pushStatus = new Map<string, number>()
  const devices = new Map<string, Awaited<ReturnType<typeof browserKeys>>>()

  async function addDevice(endpoint: string, user = 'u1') {
    const b = await browserKeys()
    devices.set(endpoint, b)
    subs.set(endpoint, {
      endpoint,
      user_id: user,
      p256dh: b.p256dh,
      auth: b.authB64,
      origin: 'https://urlife.example',
      last_sent_day: null,
      failures: 0,
    })
  }

  const reply = (body: unknown, status = 200) =>
    new Response(body == null ? null : JSON.stringify(body), { status })

  const fetchFn = (async (input: string | URL | Request, init: RequestInit = {}) => {
    const url = new URL(String(input))
    const method = init.method ?? 'GET'
    const headers = Object.fromEntries(new Headers(init.headers).entries())
    if (url.host === 'proj.supabase.co') {
      if (url.pathname.startsWith('/rest/v1/')) expect(headers.apikey).toBe('service-key')
      if (url.pathname === '/auth/v1/user') {
        return headers.authorization === 'Bearer user-token'
          ? reply({ id: 'u1', email: 'a@b.it' })
          : reply({ msg: 'invalid' }, 401)
      }
      if (url.pathname === '/rest/v1/push_config') {
        if (method === 'GET') return reply([...config].map(([key, value]) => ({ key, value })))
        const rows = JSON.parse(String(init.body)) as { key: string; value: string }[]
        const ignore = headers.prefer.includes('ignore-duplicates')
        for (const r of rows) if (!(ignore && config.has(r.key))) config.set(r.key, r.value)
        return reply(null, 201)
      }
      if (url.pathname === '/rest/v1/rpc/urlife_push_targets') {
        return reply(
          [...subs.values()]
            .filter((s) => settings.get(s.user_id)?.notificationsEnabled === true)
            .map((s) => ({
              ...s,
              time_zone: 'Europe/Rome',
              checkin: settings.get(s.user_id),
              general: { dayEndHour: 4 },
              done_days: done.get(s.user_id) ?? [],
            })),
        )
      }
      if (url.pathname === '/rest/v1/push_subscriptions') {
        const endpoint = url.searchParams.get('endpoint')!.replace(/^eq\./, '')
        const s = subs.get(endpoint)
        if (method === 'GET') {
          const user = url.searchParams.get('user_id')?.replace(/^eq\./, '')
          return reply(s && s.user_id === user ? [s] : [])
        }
        if (method === 'DELETE') subs.delete(endpoint)
        if (method === 'PATCH' && s) Object.assign(s, JSON.parse(String(init.body)))
        return reply(null, 204)
      }
      throw new Error(`richiesta inattesa ${method} ${url}`)
    }
    // servizio push
    pushes.push({ endpoint: String(input), headers, body: init.body as Bytes })
    return new Response(null, { status: pushStatus.get(String(input)) ?? 201 })
  }) as typeof fetch

  let clock = new Date('2026-12-10T20:02:00Z') // 21:02 a Roma
  const handle = createHandler({
    supabaseUrl: 'https://proj.supabase.co',
    serviceKey: 'service-key',
    anonKey: 'eyJanon',
    fetch: fetchFn,
    now: () => clock,
  })
  const run = (secret = 'segreto') =>
    handle(
      new Request('https://proj.supabase.co/functions/v1/checkin-push', {
        method: 'POST',
        headers: { 'x-urlife-cron': secret, 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'run' }),
      }),
    )
  return {
    config,
    subs,
    settings,
    done,
    pushes,
    pushStatus,
    devices,
    addDevice,
    handle,
    run,
    setNow: (iso: string) => (clock = new Date(iso)),
  }
}

describe('server checkin-push', () => {
  it('GET: genera le chiavi una volta sola e salva l’indirizzo per il cron', async () => {
    const w = await fakeWorld()
    const res = await w.handle(new Request('https://x/', { method: 'GET' }))
    expect(res.headers.get('access-control-allow-origin')).toBe('*')
    const { publicKey } = (await res.json()) as { publicKey: string }
    expect(b64urlDecode(publicKey)).toHaveLength(65)
    expect(w.config.get('function_url')).toBe('https://proj.supabase.co/functions/v1/checkin-push')
    expect(w.config.get('function_key')).toBe('eyJanon')
    const again = (await (await w.handle(new Request('https://x/'))).json()) as {
      publicKey: string
    }
    expect(again.publicKey).toBe(publicKey)
    expect((await w.handle(new Request('https://x/', { method: 'OPTIONS' }))).status).toBe(204)
  })

  it('run: rifiuta senza il segreto del cron', async () => {
    const w = await fakeWorld()
    expect((await w.run('sbagliato')).status).toBe(403)
    expect(w.pushes).toHaveLength(0)
  })

  it('run: manda il promemoria cifrato una volta al giorno e solo se il check-in non è fatto', async () => {
    const w = await fakeWorld()
    await w.addDevice('https://fcm.googleapis.com/fcm/send/aaa')
    await w.addDevice('https://web.push.apple.com/bbb')
    await w.addDevice('https://updates.push.services.mozilla.com/ccc', 'u2')
    w.settings.set('u1', { notificationsEnabled: true, time: '21:00' })
    w.settings.set('u2', { notificationsEnabled: true, time: '21:00' })
    w.done.set('u2', ['2026-12-10'])

    const res = await w.run()
    expect(await res.json()).toEqual({ checked: 3, sent: 2, gone: 0, failed: 0 })
    expect(w.pushes.map((p) => new URL(p.endpoint).host)).toEqual([
      'fcm.googleapis.com',
      'web.push.apple.com',
    ])
    const apple = w.pushes[1]
    expect(apple.headers['content-encoding']).toBe('aes128gcm')
    expect(apple.headers.ttl).toBe('3600')
    expect(apple.headers.authorization).toMatch(/^vapid t=.+\..+\..+, k=/)
    expect(apple.headers.authorization).toContain(`k=${w.config.get('vapid_public')}`)
    const d = w.devices.get(apple.endpoint)!
    expect(JSON.parse(await decrypt(apple.body, d.pair.privateKey, d.pub, d.auth))).toEqual({
      ...CHECKIN_NOTIFICATION,
      url: '/checkin?day=2026-12-10',
      tag: 'urlife-checkin',
    })
    expect(w.subs.get(apple.endpoint)!.last_sent_day).toBe('2026-12-10')

    // 5 minuti dopo: già mandato
    w.setNow('2026-12-10T20:07:00Z')
    expect(await (await w.run()).json()).toEqual({ checked: 3, sent: 0, gone: 0, failed: 0 })
  })

  it('run: cancella le iscrizioni scadute (410) e conta gli errori', async () => {
    const w = await fakeWorld()
    await w.addDevice('https://fcm.googleapis.com/fcm/send/scaduta')
    await w.addDevice('https://fcm.googleapis.com/fcm/send/errore')
    w.settings.set('u1', { notificationsEnabled: true, time: '21:00' })
    w.pushStatus.set('https://fcm.googleapis.com/fcm/send/scaduta', 410)
    w.pushStatus.set('https://fcm.googleapis.com/fcm/send/errore', 500)
    expect(await (await w.run()).json()).toEqual({ checked: 2, sent: 0, gone: 1, failed: 1 })
    expect(w.subs.has('https://fcm.googleapis.com/fcm/send/scaduta')).toBe(false)
    const err = w.subs.get('https://fcm.googleapis.com/fcm/send/errore')!
    expect(err.failures).toBe(1)
    expect(err.last_sent_day).toBeNull() // al prossimo giro riprova
  })

  it('test: push di prova solo al proprio dispositivo', async () => {
    const w = await fakeWorld()
    await w.addDevice('https://web.push.apple.com/mio')
    await w.addDevice('https://web.push.apple.com/altrui', 'u2')
    const send = (endpoint: string, token = 'user-token') =>
      w.handle(
        new Request('https://x/', {
          method: 'POST',
          headers: { Authorization: `Bearer ${token}` },
          body: JSON.stringify({ action: 'test', endpoint }),
        }),
      )
    expect((await send('https://web.push.apple.com/mio', 'falso')).status).toBe(401)
    expect((await send('https://web.push.apple.com/altrui')).status).toBe(404)
    expect((await send('https://web.push.apple.com/mio')).status).toBe(200)
    const d = w.devices.get('https://web.push.apple.com/mio')!
    const msg = JSON.parse(await decrypt(w.pushes[0].body, d.pair.privateKey, d.pub, d.auth))
    expect(msg.tag).toBe('urlife-test')
  })
})
