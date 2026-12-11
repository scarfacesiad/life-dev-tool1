import type { SupabaseClient } from '@supabase/supabase-js'
import type { CursorStore, Remote, RemoteRow, SyncCursor } from './engine'

const COLUMNS = 'tbl,id,data,updated_at,deleted,synced_at'

/** La tabella `records` di Supabase (vedi `supabase/schema.sql`). */
export function supabaseRemote(client: SupabaseClient, userId: string): Remote {
  return {
    async upsert(rows: RemoteRow[]) {
      if (!rows.length) return
      const { error } = await client.from('records').upsert(
        rows.map((r) => ({
          user_id: userId,
          tbl: r.tbl,
          id: r.id,
          data: r.data,
          updated_at: r.updated_at,
          deleted: r.deleted,
        })),
        { onConflict: 'user_id,tbl,id' },
      )
      if (error) throw error
    },

    async fetchSince(since, offset, limit) {
      let q = client.from('records').select(COLUMNS).eq('user_id', userId)
      if (since) q = q.gte('synced_at', since)
      const { data, error } = await q
        .order('synced_at', { ascending: true })
        .order('tbl', { ascending: true })
        .order('id', { ascending: true })
        .range(offset, offset + limit - 1)
      if (error) throw error
      return (data ?? []) as RemoteRow[]
    },
  }
}

const CURSOR_KEY = 'urlife.sync'

/** Punto a cui è arrivata la sync, per dispositivo (non si sincronizza). */
export const localCursorStore: CursorStore = {
  load() {
    try {
      const raw = localStorage.getItem(CURSOR_KEY)
      return raw ? (JSON.parse(raw) as SyncCursor) : null
    } catch {
      return null
    }
  },
  save(cursor) {
    localStorage.setItem(CURSOR_KEY, JSON.stringify(cursor))
  },
}

/**
 * Dopo un import o "cancella tutto": la prossima sync riconfronta tutto (scarica e invia ogni
 * record; per ognuno resta la versione più recente). Si ricorda di quale account erano i dati.
 */
export function forgetSyncProgress() {
  try {
    const c = localCursorStore.load()
    if (c) localCursorStore.save({ ...c, lastPushAt: null, lastPullAt: null })
  } catch {
    // localStorage non disponibile: niente da fare
  }
}
