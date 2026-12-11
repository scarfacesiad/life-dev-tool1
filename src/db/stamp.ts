import type Dexie from 'dexie'
import type { Transaction } from 'dexie'
import { nowIso } from './ids'

/**
 * "Timbro" delle modifiche per la sincronizzazione.
 *
 * Ogni scrittura fatta dall'app (add, put, update, anche gli "Annulla" che rimettono una copia
 * vecchia di un record) riceve `updatedAt = adesso`: così la sync la riconosce come la versione
 * più recente. Per `settings` si salva anche l'ora di ogni campo cambiato (`fields`), per unire
 * le impostazioni campo per campo tra dispositivi.
 *
 * Le transazioni "raw" (dati arrivati dal server, dati iniziali, import di un backup solo locale)
 * non vengono timbrate: tengono le date che hanno.
 */
const rawTransactions = new WeakSet<object>()

export function markRaw(tx: Transaction) {
  rawTransactions.add(tx)
}

function isRaw(tx: Transaction | undefined): boolean {
  for (let t = tx as (Transaction & { parent?: Transaction }) | undefined; t; t = t.parent)
    if (rawTransactions.has(t)) return true
  return false
}

/** Esegue `fn` in una transazione "raw" (le scritture tengono il loro `updatedAt`). */
export function rawTransaction<T>(db: Dexie, fn: () => Promise<T>): Promise<T> {
  return db.transaction('rw', db.tables, async (tx) => {
    markRaw(tx)
    return fn()
  })
}

type Fields = Record<string, string>
type AnyRecord = Record<string, unknown>

const isObject = (v: unknown): v is AnyRecord => !!v && typeof v === 'object' && !Array.isArray(v)

/** Campi di `next` diversi da `prev` (confronto per valore). */
export function changedFields(prev: unknown, next: unknown): string[] {
  if (!isObject(next)) return []
  const before = isObject(prev) ? prev : {}
  return Object.keys(next).filter((k) => JSON.stringify(before[k]) !== JSON.stringify(next[k]))
}

/** Listener chiamati a ogni scrittura (anche raw): la sync li usa per partire. */
const writeListeners = new Set<(raw: boolean) => void>()

export function onLocalWrite(listener: (raw: boolean) => void) {
  writeListeners.add(listener)
  return () => {
    writeListeners.delete(listener)
  }
}

const notify = (raw: boolean) => writeListeners.forEach((l) => l(raw))

export function installStamping(db: Dexie) {
  for (const table of db.tables) {
    if (table.name === 'tombstones') {
      table.hook('creating', (_k, _o, tx) => notify(isRaw(tx)))
      continue
    }
    const isSettings = table.name === 'settings'

    table.hook('creating', (_key, record: unknown, tx) => {
      const obj = record as AnyRecord
      const raw = isRaw(tx)
      notify(raw)
      if (raw) return
      const now = nowIso()
      obj.updatedAt = now
      if (isSettings && isObject(obj.value)) {
        const fields: Fields = { ...((obj.fields as Fields | undefined) ?? {}) }
        for (const k of Object.keys(obj.value)) fields[k] = now
        obj.fields = fields
      }
    })

    table.hook('updating', (modifications: object, _key, record: unknown, tx) => {
      const mods = modifications as AnyRecord
      const obj = record as AnyRecord
      const raw = isRaw(tx)
      notify(raw)
      if (raw) return undefined
      const now = nowIso()
      const extra: AnyRecord = { updatedAt: now }
      if (isSettings) {
        // put() sostituisce tutto il record: `fields` va sempre riscritto, o si perderebbe.
        // Dexie descrive le modifiche come `value` intero o come percorsi `value.campo`.
        const fields: Fields = { ...((obj.fields as Fields | undefined) ?? {}) }
        const changed = new Set<string>()
        if ('value' in mods) changedFields(obj.value, mods.value).forEach((k) => changed.add(k))
        for (const path of Object.keys(mods))
          if (path.startsWith('value.')) changed.add(path.slice(6).split('.')[0])
        for (const k of changed) fields[k] = now
        extra.fields = fields
      }
      return extra
    })

    table.hook('deleting', (_k, _o, tx) => notify(isRaw(tx)))
  }
}
