import type { Table } from 'dexie'
import type { UrLifeDB } from '@/db/db'
import { rawTransaction } from '@/db/stamp'
import type { SettingRecord, Tombstone } from '@/db/types'
import { mergeSettingRecords } from './mergeSettings'

/**
 * Sincronizzazione tra IndexedDB (fonte locale, l'app resta offline-first) e la tabella
 * `records` di Supabase. Un giro = **scarica** le novità, poi **invia** le modifiche locali.
 *
 * - Vince la modifica più recente (`updatedAt`) per ogni record; il server applica la stessa regola
 *   (trigger in `supabase/schema.sql`), quindi un dispositivo rimasto offline non sovrascrive
 *   dati più nuovi.
 * - Le eliminazioni viaggiano come righe `deleted` (dai `tombstones` locali).
 * - `settings` si uniscono campo per campo (`mergeSettings.ts`), il tema è la riga `theme/theme`.
 * - Tabelle con indice unico (`checkins.day`, `sleepEntries.day`): se due dispositivi hanno creato
 *   un record per lo stesso giorno con id diversi, resta il più recente e l'altro viene eliminato.
 */

export interface RemoteRow {
  tbl: string
  id: string
  data: unknown
  updated_at: string
  deleted: boolean
  synced_at?: string
}

/** Il server (Supabase in produzione, finto nei test). */
export interface Remote {
  /** Inserisce o aggiorna (il server tiene comunque la versione più recente). */
  upsert(rows: RemoteRow[]): Promise<void>
  /** Righe con `synced_at >= since` (tutte se `since` è null), in ordine di `synced_at`. */
  fetchSince(since: string | null, offset: number, limit: number): Promise<RemoteRow[]>
}

export interface SyncCursor {
  userId: string
  /** Email dell'account (per la domanda al cambio di account sullo stesso dispositivo). */
  email?: string
  /** Ora (del dispositivo) dell'ultimo invio riuscito. */
  lastPushAt: string | null
  /** `synced_at` (del server) più recente già scaricato. */
  lastPullAt: string | null
}

export interface CursorStore {
  load(): SyncCursor | null
  save(cursor: SyncCursor): void
}

export interface ThemeAdapter {
  get(): { value: unknown; updatedAt: string }
  applyRemote(value: unknown, updatedAt: string): void
}

export interface SyncResult {
  pulled: number
  pushed: number
  /** Primo giro con questo account su questo dispositivo: i dati locali sono stati uniti. */
  firstLink: boolean
}

export const THEME_TBL = 'theme'
/** Righe per richiesta. */
export const PAGE = 500
/** Margine per non perdere righe salvate sul server "nello stesso istante" dell'ultimo download. */
export const PULL_OVERLAP_MS = 60_000
/**
 * Le eliminazioni già inviate e più vecchie di così si tolgono dal dispositivo (sul server la riga
 * `deleted` resta, quindi un dispositivo rimasto indietro le riceve comunque).
 */
export const TOMBSTONE_KEEP_MS = 90 * 86_400_000

const ms = (iso: string | null | undefined) => {
  const t = iso ? Date.parse(iso) : NaN
  return Number.isNaN(t) ? -Infinity : t
}
const iso = (t: number) => new Date(t).toISOString()

type AnyRecord = Record<string, unknown> & { updatedAt?: string }

export function createSyncEngine(opts: {
  db: UrLifeDB
  remote: Remote
  userId: string
  email?: string
  cursors: CursorStore
  theme?: ThemeAdapter
  now?: () => number
}) {
  const { db, remote, userId, email, cursors, theme } = opts
  const now = opts.now ?? Date.now

  /**
   * Versioni già allineate col server (`tbl:id` → updatedAt in ms): appena scaricate o appena
   * inviate. Non si rimandano (niente "ping-pong" tra dispositivi).
   */
  const inSync = new Map<string, number>()
  const k = (tbl: string, id: string) => `${tbl}:${id}`

  const syncedTables = () => db.tables.filter((t) => t.name !== 'tombstones')
  const tableByName = (name: string) => syncedTables().find((t) => t.name === name)

  /** `fresh`: prima volta con questo account su questo dispositivo. */
  function loadCursor(): { cursor: SyncCursor; fresh: boolean } {
    const c = cursors.load()
    // altro account sullo stesso dispositivo (o prima volta): si riparte da zero, cioè si
    // scarica tutto e si invia tutto (i dati vengono uniti, record per record)
    if (!c || c.userId !== userId)
      return { cursor: { userId, email, lastPushAt: null, lastPullAt: null }, fresh: true }
    return { cursor: email ? { ...c, email } : c, fresh: false }
  }

  // ---------- Download ----------

  async function pull(cursor: SyncCursor): Promise<number> {
    const since = cursor.lastPullAt ? iso(ms(cursor.lastPullAt) - PULL_OVERLAP_MS) : null
    let offset = 0
    let applied = 0
    let maxSynced = cursor.lastPullAt
    for (;;) {
      const rows = await remote.fetchSince(since, offset, PAGE)
      if (rows.length) {
        applied += await applyRows(rows)
        for (const r of rows) if (ms(r.synced_at) > ms(maxSynced)) maxSynced = r.synced_at ?? null
      }
      if (rows.length < PAGE) break
      offset += rows.length
    }
    cursor.lastPullAt = maxSynced
    return applied
  }

  /** Applica le righe del server. Restituisce quante hanno cambiato qualcosa in locale. */
  async function applyRows(rows: RemoteRow[]): Promise<number> {
    let changed = 0
    const themeRows = rows.filter((r) => r.tbl === THEME_TBL)
    await rawTransaction(db, async () => {
      for (const row of rows) {
        if (row.tbl === THEME_TBL) continue
        const table = tableByName(row.tbl)
        if (!table) continue // tabella di una versione più nuova dell'app: si ignora
        if (await applyRow(table, row)) changed++
      }
    })
    for (const row of themeRows) {
      if (!theme || row.deleted) continue
      const data = row.data as { value: unknown; updatedAt: string } | null
      const remoteAt = ms(data?.updatedAt ?? row.updated_at)
      inSync.set(k(THEME_TBL, 'theme'), remoteAt)
      if (data && remoteAt > ms(theme.get().updatedAt)) {
        theme.applyRemote(data.value, iso(remoteAt))
        changed++
      }
    }
    return changed
  }

  async function putTombstone(table: string, id: string, deletedAt: string) {
    await db.tombstones.put({ id, table, deletedAt })
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  async function applyRow(table: Table<any, any>, row: RemoteRow): Promise<boolean> {
    const tbl = table.name
    const id = row.id
    const local = (await table.get(id)) as AnyRecord | undefined
    const tomb = await db.tombstones.get(id)
    const tombAt = tomb && tomb.table === tbl ? ms(tomb.deletedAt) : -Infinity
    const localAt = ms(local?.updatedAt)

    if (row.deleted) {
      const remoteAt = ms(row.updated_at)
      inSync.set(k(`-${tbl}`, id), remoteAt)
      if (local && localAt >= remoteAt) return false // modificato qui dopo: vince il locale
      if (local) await table.delete(id)
      if (tombAt < remoteAt) await putTombstone(tbl, id, iso(remoteAt))
      return !!local
    }

    const data = row.data as AnyRecord | null
    if (!data) return false

    if (tbl === 'settings') {
      const remoteRec = data as unknown as SettingRecord
      if (tombAt >= ms(remoteRec.updatedAt)) return false
      const merged = mergeSettingRecords(local as SettingRecord | undefined, remoteRec, now())
      if (merged.sameAsRemote) inSync.set(k(tbl, id), ms(merged.record.updatedAt))
      if (merged.sameAsLocal) return false
      await table.put(merged.record)
      if (tomb) await db.tombstones.delete(id)
      return true
    }

    const remoteAt = ms(data.updatedAt ?? row.updated_at)
    inSync.set(k(tbl, id), remoteAt)
    if (local && localAt >= remoteAt) return false
    if (tombAt >= remoteAt) return false // eliminato qui dopo: vince l'eliminazione

    // indici unici (es. un solo check-in per giorno): resta il più recente
    for (const index of table.schema.indexes) {
      if (!index.unique || typeof index.keyPath !== 'string') continue
      const value = data[index.keyPath]
      if (value == null) continue
      const other = (await table
        .where(index.keyPath)
        .equals(value as string)
        .first()) as AnyRecord | undefined
      if (!other || other.id === id) continue
      const stamp = iso(Math.max(now(), remoteAt, ms(other.updatedAt)) + 1)
      if (ms(other.updatedAt) >= remoteAt) {
        // vince il record locale: quello arrivato va eliminato anche sul server
        await putTombstone(tbl, id, stamp)
        inSync.delete(k(tbl, id))
        return false
      }
      await table.delete(other.id as string)
      await putTombstone(tbl, other.id as string, stamp)
    }

    await table.put(data)
    if (tomb) await db.tombstones.delete(id)
    return true
  }

  // ---------- Invio ----------

  async function push(cursor: SyncCursor): Promise<number> {
    const startedAt = now()
    const since = cursor.lastPushAt
    const rows: RemoteRow[] = []

    for (const table of syncedTables()) {
      const records = (
        since ? await table.where('updatedAt').above(since).toArray() : await table.toArray()
      ) as AnyRecord[]
      for (const r of records) {
        const id = String(table.name === 'settings' ? r.key : r.id)
        if (inSync.get(k(table.name, id)) === ms(r.updatedAt)) continue
        rows.push({
          tbl: table.name,
          id,
          data: r,
          updated_at: r.updatedAt ?? iso(startedAt),
          deleted: false,
        })
      }
    }

    const tombs: Tombstone[] = since
      ? await db.tombstones.where('deletedAt').above(since).toArray()
      : await db.tombstones.toArray()
    for (const t of tombs) {
      if (inSync.get(k(`-${t.table}`, t.id)) === ms(t.deletedAt)) continue
      rows.push({ tbl: t.table, id: t.id, data: null, updated_at: t.deletedAt, deleted: true })
    }

    if (theme) {
      const th = theme.get()
      const at = ms(th.updatedAt)
      if ((!since || at > ms(since)) && inSync.get(k(THEME_TBL, 'theme')) !== at)
        rows.push({
          tbl: THEME_TBL,
          id: 'theme',
          data: { value: th.value, updatedAt: th.updatedAt },
          updated_at: th.updatedAt,
          deleted: false,
        })
    }

    for (let i = 0; i < rows.length; i += PAGE) {
      const batch = rows.slice(i, i + PAGE)
      // segnate prima di inviarle: l'eco di Realtime può arrivare prima della risposta del server
      const before = batch.map((r) => {
        const key = k(r.deleted ? `-${r.tbl}` : r.tbl, r.id)
        const prev = inSync.get(key)
        inSync.set(key, ms(r.updated_at))
        return [key, prev] as const
      })
      try {
        await remote.upsert(batch)
      } catch (e) {
        for (const [key, prev] of before)
          if (prev === undefined) inSync.delete(key)
          else inSync.set(key, prev)
        throw e
      }
    }

    // piccolo margine all'indietro: una scrittura iniziata prima del giro ma salvata durante la
    // lettura non va persa (al massimo viene rimandata una volta, senza effetti)
    cursor.lastPushAt = iso(startedAt - 5_000)
    return rows.length
  }

  /** Toglie le eliminazioni vecchie già inviate (non servono più a questo dispositivo). */
  async function pruneTombstones(cursor: SyncCursor) {
    if (!cursor.lastPushAt) return
    const cutoff = iso(Math.min(ms(cursor.lastPushAt), now() - TOMBSTONE_KEEP_MS))
    await db.tombstones.where('deletedAt').below(cutoff).delete()
  }

  /**
   * La riga (arrivata da Supabase Realtime) è una versione che questo dispositivo ha già: appena
   * inviata da qui o già scaricata. Serve a non fare un giro inutile dopo ogni invio.
   */
  function knows(row: Pick<RemoteRow, 'tbl' | 'id' | 'updated_at' | 'deleted'>): boolean {
    const at = inSync.get(k(row.deleted ? `-${row.tbl}` : row.tbl, row.id))
    return at !== undefined && at === ms(row.updated_at)
  }

  // ---------- Giro completo ----------

  let running: Promise<SyncResult> | null = null
  let again = false

  /** Un giro di sincronizzazione; se ne è già in corso uno, ne fa un altro subito dopo. */
  function sync(): Promise<SyncResult> {
    if (running) {
      again = true
      return running
    }
    running = (async () => {
      let total: SyncResult = { pulled: 0, pushed: 0, firstLink: false }
      try {
        do {
          again = false
          const { cursor, fresh: firstLink } = loadCursor()
          const pulled = await pull(cursor)
          cursors.save(cursor) // il download è già applicato: non va rifatto se l'invio fallisce
          const pushed = await push(cursor)
          cursors.save(cursor)
          await pruneTombstones(cursor)
          total = {
            pulled: total.pulled + pulled,
            pushed: total.pushed + pushed,
            firstLink: total.firstLink || firstLink,
          }
        } while (again)
        return total
      } finally {
        running = null
      }
    })()
    return running
  }

  return { sync, knows, userId }
}

export type SyncEngine = ReturnType<typeof createSyncEngine>
