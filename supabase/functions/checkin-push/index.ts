/**
 * UrLife — Edge Function `checkin-push` (Supabase, Deno): notifica del check-in ad app chiusa.
 *
 * Un solo file senza dipendenze, da incollare in Supabase → Edge Functions → "Deploy a new
 * function" → "Via Editor" con il nome `checkin-push` (vedi README). Serve anche `push.sql`.
 *
 *   GET            → chiave pubblica VAPID per iscrivere il dispositivo (la prima volta genera le
 *                    chiavi e salva l'indirizzo della funzione, così il cron sa chi chiamare)
 *   POST run       → dal cron (ogni 5 minuti, header x-urlife-cron): manda il push ai dispositivi
 *                    per cui è l'ora del check-in e il check-in di oggi non è fatto
 *   POST test      → dall'app (utente collegato): push di prova al proprio dispositivo
 *
 * Web Push fatto a mano con WebCrypto: cifratura aes128gcm (RFC 8291) e firma VAPID (RFC 8292).
 * La logica dell'orario è la stessa di src/features/checkin/notifyLogic.ts, ma nel fuso orario
 * del dispositivo (il server gira in UTC).
 */

type Bytes = Uint8Array<ArrayBuffer>

// ----- costanti condivise con l'app (i test controllano che coincidano) -----

export const FUNCTION_NAME = 'checkin-push'
export const NOTIFY_WINDOW_HOURS = 3
export const CHECKIN_NOTIFICATION = {
  title: 'È ora del tuo check-in 🌙',
  body: 'Cinque domande veloci per chiudere la giornata.',
}
export const CHECKIN_NOTIFICATION_TAG = 'urlife-checkin'
export const checkinUrl = (day: string) => `/checkin?day=${day}`
export const TEST_NOTIFICATION = {
  title: 'UrLife',
  body: 'Le notifiche push funzionano 👌',
  url: '/impostazioni?tab=checkin',
  tag: 'urlife-test',
}

// ----- byte e base64url -----

export function b64urlEncode(bytes: Uint8Array) {
  let bin = ''
  for (const b of bytes) bin += String.fromCharCode(b)
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

export function b64urlDecode(s: string): Bytes {
  const pad = '='.repeat((4 - (s.length % 4)) % 4)
  const bin = atob((s + pad).replace(/-/g, '+').replace(/_/g, '/'))
  return Uint8Array.from(bin, (c) => c.charCodeAt(0))
}

function concat(...parts: Uint8Array[]): Bytes {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0))
  let at = 0
  for (const p of parts) {
    out.set(p, at)
    at += p.length
  }
  return out
}

const utf8 = (s: string): Bytes => {
  const enc = new TextEncoder().encode(s)
  return concat(enc)
}

async function hkdf(salt: Bytes, ikm: Bytes, info: Bytes, length: number): Promise<Bytes> {
  const key = await crypto.subtle.importKey('raw', ikm, 'HKDF', false, ['deriveBits'])
  const bits = await crypto.subtle.deriveBits(
    { name: 'HKDF', hash: 'SHA-256', salt, info },
    key,
    length * 8,
  )
  return new Uint8Array(bits)
}

// ----- cifratura del messaggio (RFC 8291, aes128gcm) -----

export interface EncryptOptions {
  /** Solo per i test (vettore dell'RFC): sale e chiave effimera fissi. */
  salt?: Bytes
  senderPrivateJwk?: JsonWebKey
  senderPublic?: Bytes
}

/** Corpo cifrato da mandare al servizio push (Content-Encoding: aes128gcm). */
export async function encryptPayload(
  plaintext: Uint8Array,
  p256dh: string,
  authSecret: string,
  opts: EncryptOptions = {},
): Promise<Bytes> {
  const uaPublic = b64urlDecode(p256dh)
  const auth = b64urlDecode(authSecret)
  const uaKey = await crypto.subtle.importKey(
    'raw',
    uaPublic,
    { name: 'ECDH', namedCurve: 'P-256' },
    false,
    [],
  )

  let senderPrivate: CryptoKey
  let senderPublic: Bytes
  if (opts.senderPrivateJwk && opts.senderPublic) {
    senderPrivate = await crypto.subtle.importKey(
      'jwk',
      opts.senderPrivateJwk,
      { name: 'ECDH', namedCurve: 'P-256' },
      false,
      ['deriveBits'],
    )
    senderPublic = opts.senderPublic
  } else {
    const pair = (await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, [
      'deriveBits',
    ])) as CryptoKeyPair
    senderPrivate = pair.privateKey
    senderPublic = new Uint8Array(await crypto.subtle.exportKey('raw', pair.publicKey))
  }

  const shared = new Uint8Array(
    await crypto.subtle.deriveBits({ name: 'ECDH', public: uaKey }, senderPrivate, 256),
  )
  const ikm = await hkdf(auth, shared, concat(utf8('WebPush: info\0'), uaPublic, senderPublic), 32)
  const salt = opts.salt ?? crypto.getRandomValues(new Uint8Array(16))
  const cek = await hkdf(salt, ikm, utf8('Content-Encoding: aes128gcm\0'), 16)
  const nonce = await hkdf(salt, ikm, utf8('Content-Encoding: nonce\0'), 12)

  const key = await crypto.subtle.importKey('raw', cek, 'AES-GCM', false, ['encrypt'])
  // un solo record: testo + delimitatore 0x02 (ultimo record), senza riempimento
  const cipher = new Uint8Array(
    await crypto.subtle.encrypt(
      { name: 'AES-GCM', iv: nonce, tagLength: 128 },
      key,
      concat(plaintext, new Uint8Array([2])),
    ),
  )
  const rs = 4096
  const header = concat(
    salt,
    new Uint8Array([(rs >>> 24) & 255, (rs >>> 16) & 255, (rs >>> 8) & 255, rs & 255]),
    new Uint8Array([senderPublic.length]),
    senderPublic,
  )
  return concat(header, cipher)
}

// ----- chiavi e firma VAPID (RFC 8292) -----

export interface VapidKeys {
  /** Chiave pubblica non compressa (65 byte) in base64url: va all'app. */
  publicKey: string
  /** Chiave privata in formato JWK (JSON): resta sul server. */
  privateJwk: string
}

export async function generateVapidKeys(): Promise<VapidKeys> {
  const pair = (await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, [
    'sign',
    'verify',
  ])) as CryptoKeyPair
  const pub = new Uint8Array(await crypto.subtle.exportKey('raw', pair.publicKey))
  const jwk = await crypto.subtle.exportKey('jwk', pair.privateKey)
  return {
    publicKey: b64urlEncode(pub),
    privateJwk: JSON.stringify({ kty: jwk.kty, crv: jwk.crv, x: jwk.x, y: jwk.y, d: jwk.d }),
  }
}

/** Token VAPID (JWT ES256) per l'origine del servizio push. */
export async function vapidJwt(audience: string, subject: string, privateJwk: string, now: Date) {
  const key = await crypto.subtle.importKey(
    'jwk',
    JSON.parse(privateJwk) as JsonWebKey,
    { name: 'ECDSA', namedCurve: 'P-256' },
    false,
    ['sign'],
  )
  const part = (o: object) => b64urlEncode(utf8(JSON.stringify(o)))
  const exp = Math.floor(now.getTime() / 1000) + 12 * 3600
  const unsigned = `${part({ typ: 'JWT', alg: 'ES256' })}.${part({ aud: audience, exp, sub: subject })}`
  const sig = new Uint8Array(
    await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, utf8(unsigned)),
  )
  return `${unsigned}.${b64urlEncode(sig)}`
}

export interface PushTarget {
  endpoint: string
  p256dh: string
  auth: string
}

export interface PushMessage {
  title: string
  body: string
  url: string
  tag: string
}

/** Manda un push. Restituisce lo stato HTTP del servizio push (201 = consegnato al servizio). */
export async function sendPush(
  target: PushTarget,
  message: PushMessage,
  vapid: VapidKeys & { subject: string },
  doFetch: typeof fetch = fetch,
  now = new Date(),
) {
  const body = await encryptPayload(utf8(JSON.stringify(message)), target.p256dh, target.auth)
  const jwt = await vapidJwt(new URL(target.endpoint).origin, vapid.subject, vapid.privateJwk, now)
  const res = await doFetch(target.endpoint, {
    method: 'POST',
    headers: {
      Authorization: `vapid t=${jwt}, k=${vapid.publicKey}`,
      'Content-Encoding': 'aes128gcm',
      'Content-Type': 'application/octet-stream',
      // se il dispositivo è spento per più di un'ora la notifica non serve più
      TTL: '3600',
      Urgency: 'high',
      // un nuovo promemoria sostituisce quello non ancora consegnato
      Topic: message.tag,
    },
    body,
  })
  return res.status
}

// ----- quando notificare (come notifyLogic.ts, nel fuso del dispositivo) -----

const HOUR = 3_600_000
const pad = (n: number) => String(n).padStart(2, '0')

/** Istante "da orologio a muro": i campi UTC sono l'ora locale nel fuso indicato. */
export function wallClock(now: Date, timeZone: string) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    hourCycle: 'h23',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }).formatToParts(now)
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value)
  return Date.UTC(
    get('year'),
    get('month') - 1,
    get('day'),
    get('hour') % 24,
    get('minute'),
    get('second'),
  )
}

export interface DueInput {
  checkin: Record<string, unknown> | null
  general: Record<string, unknown> | null
  time_zone: string | null
  last_sent_day: string | null
  done_days: string[] | null
}

/** Giorno logico per cui mandare adesso il push, oppure null. */
export function dayToNotify(t: DueInput, now: Date): string | null {
  if (t.checkin?.notificationsEnabled !== true) return null
  const rawTime = t.checkin?.time
  const time = typeof rawTime === 'string' && /^\d{1,2}:\d{2}$/.test(rawTime) ? rawTime : '21:00'
  const rawEnd = Number(t.general?.dayEndHour)
  const dayEndHour = Number.isFinite(rawEnd) && rawEnd >= 0 && rawEnd <= 12 ? rawEnd : 4

  let wall: number
  try {
    wall = wallClock(now, t.time_zone || 'Europe/Rome')
  } catch {
    wall = wallClock(now, 'Europe/Rome') // fuso non valido
  }
  const shifted = new Date(wall - dayEndHour * HOUR)
  const day = `${shifted.getUTCFullYear()}-${pad(shifted.getUTCMonth() + 1)}-${pad(shifted.getUTCDate())}`
  if (t.last_sent_day === day || (t.done_days ?? []).includes(day)) return null

  const [y, m, d] = day.split('-').map(Number)
  const [h, min] = time.split(':').map(Number)
  let due = Date.UTC(y, m - 1, d, h, min)
  if (h < dayEndHour) due += 24 * HOUR // prima della fine giornata = data successiva
  if (wall < due || wall >= due + NOTIFY_WINDOW_HOURS * HOUR) return null
  return day
}

// ----- il server -----

export interface ServerEnv {
  supabaseUrl: string
  /** Chiave service role (o secret key): legge e scrive superando le regole RLS. */
  serviceKey: string
  /** Chiave pubblica del progetto (anon), per il controllo JWT del gateway sulle chiamate del cron. */
  anonKey?: string
  /** Contatto della firma VAPID (facoltativo: di default l'indirizzo dell'app). */
  vapidSubject?: string
  fetch?: typeof fetch
  now?: () => Date
}

interface TargetRow extends DueInput, PushTarget {
  user_id: string
  origin: string | null
  failures?: number | null
}

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
}

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS, 'Content-Type': 'application/json' },
  })

const isJwt = (key: string) => key.startsWith('eyJ')

export function createHandler(env: ServerEnv) {
  const doFetch = env.fetch ?? fetch
  const now = env.now ?? (() => new Date())
  const base = env.supabaseUrl.replace(/\/+$/, '')

  const keyHeaders = (key: string): Record<string, string> =>
    isJwt(key) ? { apikey: key, Authorization: `Bearer ${key}` } : { apikey: key }

  async function rest(path: string, init: RequestInit = {}) {
    const res = await doFetch(`${base}/rest/v1/${path}`, {
      ...init,
      headers: {
        ...keyHeaders(env.serviceKey),
        'Content-Type': 'application/json',
        ...(init.headers as Record<string, string> | undefined),
      },
    })
    if (!res.ok) throw new Error(`database ${res.status}: ${await res.text()}`)
    const text = await res.text()
    return text ? (JSON.parse(text) as unknown) : null
  }

  async function readConfig() {
    const rows = (await rest('push_config?select=key,value')) as { key: string; value: string }[]
    return Object.fromEntries(rows.map((r) => [r.key, r.value])) as Record<string, string>
  }

  const putConfig = (values: Record<string, string>, onlyIfMissing: boolean) =>
    rest('push_config?on_conflict=key', {
      method: 'POST',
      headers: {
        Prefer: `resolution=${onlyIfMissing ? 'ignore' : 'merge'}-duplicates,return=minimal`,
      },
      body: JSON.stringify(Object.entries(values).map(([key, value]) => ({ key, value }))),
    })

  /** Chiavi VAPID (generate la prima volta) e indirizzo della funzione per il cron. */
  async function ensureConfig() {
    let cfg = await readConfig()
    if (!cfg.vapid_public || !cfg.vapid_private) {
      const keys = await generateVapidKeys()
      // se due richieste generano insieme, vince la prima salvata
      await putConfig({ vapid_public: keys.publicKey, vapid_private: keys.privateJwk }, true)
      cfg = await readConfig()
    }
    const wanted: Record<string, string> = { function_url: `${base}/functions/v1/${FUNCTION_NAME}` }
    if (env.anonKey && isJwt(env.anonKey)) wanted.function_key = env.anonKey
    const changed = Object.fromEntries(Object.entries(wanted).filter(([k, v]) => cfg[k] !== v))
    if (Object.keys(changed).length) {
      await putConfig(changed, false)
      cfg = { ...cfg, ...changed }
    }
    return cfg
  }

  const vapidOf = (cfg: Record<string, string>, origin: string | null) => ({
    publicKey: cfg.vapid_public,
    privateJwk: cfg.vapid_private,
    subject: env.vapidSubject || (origin?.startsWith('https://') ? origin : base),
  })

  const byEndpoint = (endpoint: string) =>
    `push_subscriptions?endpoint=eq.${encodeURIComponent(endpoint)}`

  async function run() {
    const cfg = await ensureConfig()
    const targets = (await rest('rpc/urlife_push_targets', {
      method: 'POST',
      body: '{}',
    })) as TargetRow[]
    const at = now()
    const result = { checked: targets.length, sent: 0, gone: 0, failed: 0 }
    for (const t of targets) {
      const day = dayToNotify(t, at)
      if (!day) continue
      let status = 0
      try {
        status = await sendPush(
          t,
          { ...CHECKIN_NOTIFICATION, url: checkinUrl(day), tag: CHECKIN_NOTIFICATION_TAG },
          vapidOf(cfg, t.origin),
          doFetch,
          at,
        )
      } catch (e) {
        console.error('push non inviato', e)
      }
      if (status >= 200 && status < 300) {
        result.sent++
        await rest(byEndpoint(t.endpoint), {
          method: 'PATCH',
          body: JSON.stringify({ last_sent_day: day, failures: 0 }),
        })
      } else if (status === 404 || status === 410) {
        // iscrizione scaduta o revocata dal browser
        result.gone++
        await rest(byEndpoint(t.endpoint), { method: 'DELETE' })
      } else {
        result.failed++
        console.error(`push rifiutato (${status}) per ${new URL(t.endpoint).host}`)
        await rest(byEndpoint(t.endpoint), {
          method: 'PATCH',
          body: JSON.stringify({ failures: (t.failures ?? 0) + 1 }),
        })
      }
    }
    return result
  }

  /** Push di prova al dispositivo dell'utente collegato (token dell'app). */
  async function test(req: Request, endpoint: unknown) {
    const token = req.headers.get('authorization')?.replace(/^Bearer\s+/i, '') ?? ''
    if (!token || typeof endpoint !== 'string') return json({ error: 'bad_request' }, 400)
    const userRes = await doFetch(`${base}/auth/v1/user`, {
      headers: { apikey: env.anonKey || env.serviceKey, Authorization: `Bearer ${token}` },
    })
    if (!userRes.ok) return json({ error: 'not_signed_in' }, 401)
    const user = (await userRes.json()) as { id?: string }
    const rows = (await rest(
      `${byEndpoint(endpoint)}&user_id=eq.${encodeURIComponent(user.id ?? '')}&select=endpoint,p256dh,auth,origin`,
    )) as (PushTarget & { origin: string | null })[]
    if (!rows.length) return json({ error: 'not_subscribed' }, 404)
    const cfg = await ensureConfig()
    const status = await sendPush(
      rows[0],
      TEST_NOTIFICATION,
      vapidOf(cfg, rows[0].origin),
      doFetch,
      now(),
    )
    if (status === 404 || status === 410) {
      await rest(byEndpoint(endpoint), { method: 'DELETE' })
      return json({ error: 'gone', status }, 410)
    }
    if (status < 200 || status >= 300) return json({ error: 'push_failed', status }, 502)
    return json({ ok: true })
  }

  return async function handle(req: Request): Promise<Response> {
    try {
      if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS })
      if (req.method === 'GET') {
        const cfg = await ensureConfig()
        return json({ publicKey: cfg.vapid_public })
      }
      if (req.method !== 'POST') return json({ error: 'method_not_allowed' }, 405)
      const body = (await req.json().catch(() => ({}))) as { action?: string; endpoint?: unknown }
      if (body.action === 'run') {
        const cfg = await readConfig()
        const secret = req.headers.get('x-urlife-cron')
        if (!cfg.cron_secret || secret !== cfg.cron_secret) return json({ error: 'forbidden' }, 403)
        return json(await run())
      }
      if (body.action === 'test') return await test(req, body.endpoint)
      return json({ error: 'unknown_action' }, 400)
    } catch (e) {
      console.error(e)
      return json({ error: 'server_error', message: String((e as Error)?.message ?? e) }, 500)
    }
  }
}

// ----- avvio su Supabase (in Deno; nei test non c'è) -----

declare const Deno:
  | {
      env: { get(name: string): string | undefined }
      serve(handler: (req: Request) => Promise<Response>): unknown
    }
  | undefined

/** Prima chiave di una variabile JSON tipo SUPABASE_SECRET_KEYS = {"default": "sb_secret_…"}. */
function firstKey(raw: string | undefined) {
  if (!raw) return undefined
  try {
    return Object.values(JSON.parse(raw) as Record<string, string>)[0]
  } catch {
    return undefined
  }
}

if (typeof Deno !== 'undefined') {
  const get = (name: string) => Deno!.env.get(name) || undefined
  Deno.serve(
    createHandler({
      supabaseUrl: get('SUPABASE_URL') ?? '',
      serviceKey:
        get('SUPABASE_SERVICE_ROLE_KEY') ??
        firstKey(get('SUPABASE_SECRET_KEYS')) ??
        get('SUPABASE_SECRET_KEY') ??
        '',
      anonKey: get('SUPABASE_ANON_KEY'),
      vapidSubject: get('VAPID_SUBJECT'),
    }),
  )
}
