import { db } from '@/db/db'
import { nowIso } from '@/db/ids'
import { seedDatabase } from '@/db/seed'
import { getSetting, setSetting, type SettingsMap } from '@/db/settings'
import { markRaw } from '@/db/stamp'
import type { Tombstone } from '@/db/types'
import { forgetSyncProgress } from '@/sync/remote'
import { sanitizeThemeSettings, type ThemeSettings } from '@/theme/themeSettings'

/**
 * Backup completo: tutte le tabelle IndexedDB (impostazioni e tombstones comprese)
 * + il tema, che vive in localStorage.
 */
export const BACKUP_KIND = 'urlife-backup'
export const BACKUP_VERSION = 1

export interface Backup {
  kind: typeof BACKUP_KIND
  version: number
  /** Versione dello schema Dexie al momento dell'esportazione. */
  schemaVersion: number
  exportedAt: string
  tables: Record<string, Record<string, unknown>[]>
  theme: ThemeSettings | null
}

/** Etichette dei dati principali, per il riepilogo prima dell'importazione. */
export const SUMMARY_TABLES: Array<[table: string, label: string]> = [
  ['transactions', 'Movimenti'],
  ['addictionEvents', 'Registrazioni delle dipendenze'],
  ['todos', 'To-do'],
  ['sleepEntries', 'Notti'],
  ['goals', 'Obiettivi'],
  ['checkins', 'Check-in'],
  ['events', 'Eventi del calendario'],
  ['workoutSessions', 'Allenamenti'],
  ['runs', 'Corse'],
  ['foodLogs', 'Voci del diario alimentare'],
  ['weights', 'Pesate'],
]

const tableNames = () => db.tables.map((t) => t.name)
/** Chiave primaria di una tabella ("id", per le impostazioni "key"). */
const primaryKey = (table: string) => db.table(table).schema.primKey.keyPath as string

export async function buildBackup(theme: ThemeSettings): Promise<Backup> {
  const tables: Backup['tables'] = {}
  await db.transaction('r', db.tables, async () => {
    for (const t of db.tables) tables[t.name] = (await t.toArray()) as Record<string, unknown>[]
  })
  return {
    kind: BACKUP_KIND,
    version: BACKUP_VERSION,
    schemaVersion: db.verno,
    exportedAt: nowIso(),
    tables,
    theme,
  }
}

export const backupFileName = (d = new Date()) =>
  `urlife-backup-${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}.json`

export type ParseResult =
  | {
      ok: true
      backup: Backup
      counts: Record<string, number>
      /** Tabelle del file che questa versione dell'app non conosce (ignorate). */
      unknownTables: string[]
    }
  | { ok: false; error: string }

const isObject = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v)

/** Controlla un file di backup prima di importarlo: nessuna scrittura finché non è valido. */
export function parseBackup(raw: unknown): ParseResult {
  if (!isObject(raw) || raw.kind !== BACKUP_KIND)
    return { ok: false, error: 'Questo file non è un backup di UrLife.' }
  if (typeof raw.version !== 'number' || raw.version > BACKUP_VERSION)
    return {
      ok: false,
      error: 'Il backup è stato creato da una versione più recente di UrLife: aggiorna l’app.',
    }
  if (!isObject(raw.tables)) return { ok: false, error: 'Il backup non contiene dati.' }

  const known = new Set(tableNames())
  const tables: Backup['tables'] = {}
  const counts: Record<string, number> = {}
  for (const name of known) {
    const rows = raw.tables[name]
    if (rows === undefined) {
      tables[name] = []
      counts[name] = 0
      continue
    }
    if (!Array.isArray(rows))
      return { ok: false, error: `Dati non validi nella tabella "${name}".` }
    const pk = primaryKey(name)
    const seen = new Set<string>()
    for (const r of rows) {
      if (!isObject(r) || typeof r[pk] !== 'string' || !r[pk])
        return { ok: false, error: `Un elemento della tabella "${name}" non è valido.` }
      seen.add(r[pk] as string)
    }
    if (seen.size !== rows.length)
      return { ok: false, error: `La tabella "${name}" contiene elementi doppi.` }
    tables[name] = rows as Record<string, unknown>[]
    counts[name] = rows.length
  }
  // indici unici: una sola notte e un solo check-in per giorno
  for (const name of ['sleepEntries', 'checkins']) {
    const days = tables[name].map((r) => r.day)
    if (new Set(days).size !== days.length)
      return { ok: false, error: `La tabella "${name}" ha due elementi nello stesso giorno.` }
  }
  if ((tables.settings?.length ?? 0) + (tables.moneyCategories?.length ?? 0) === 0)
    return { ok: false, error: 'Il backup è vuoto.' }

  const unknownTables = Object.keys(raw.tables).filter((n) => !known.has(n))
  return {
    ok: true,
    backup: {
      kind: BACKUP_KIND,
      version: raw.version,
      schemaVersion: typeof raw.schemaVersion === 'number' ? raw.schemaVersion : 1,
      exportedAt: typeof raw.exportedAt === 'string' ? raw.exportedAt : '',
      tables,
      theme: isObject(raw.theme)
        ? sanitizeThemeSettings(raw.theme as Partial<ThemeSettings>)
        : null,
    },
    counts,
    unknownTables,
  }
}

/** Legge il testo di un file e lo valida. */
export function parseBackupText(text: string): ParseResult {
  try {
    return parseBackup(JSON.parse(text))
  } catch {
    return { ok: false, error: 'Il file non è un JSON valido.' }
  }
}

/** Tutti i record attuali (tabella + chiave), tombstones esclusi. */
async function listRecords() {
  const out: { table: string; id: string }[] = []
  for (const t of db.tables) {
    if (t.name === 'tombstones') continue
    for (const id of await t.toCollection().primaryKeys())
      out.push({ table: t.name, id: String(id) })
  }
  return out
}

/** Eliminazioni da sincronizzare: i record di prima che non esistono più. */
async function tombstonesForMissing(before: { table: string; id: string }[]) {
  const deletedAt = nowIso()
  const gone: Tombstone[] = []
  for (const r of before) if (!(await db.table(r.table).get(r.id))) gone.push({ ...r, deletedAt })
  if (gone.length) await db.tombstones.bulkPut(gone)
}

export interface ReplaceOptions {
  /**
   * Con l'account attivo: vale su **tutti i dispositivi**. I record ricevono l'ora attuale (così
   * vincono sulle copie online) e quelli spariti diventano eliminazioni da sincronizzare.
   * Senza: cambia solo questo dispositivo e i record tengono le loro date.
   */
  everywhere?: boolean
}

/**
 * Sostituisce tutti i dati con quelli del backup, in un'unica transazione:
 * se qualcosa va storto non cambia niente.
 */
export async function restoreBackup(backup: Backup, opts: ReplaceOptions = {}) {
  await db.transaction('rw', db.tables, async (tx) => {
    if (!opts.everywhere) markRaw(tx)
    const before = opts.everywhere ? await listRecords() : []
    for (const t of db.tables) {
      await t.clear()
      const rows = backup.tables[t.name] ?? []
      if (rows.length) await t.bulkAdd(rows)
    }
    if (opts.everywhere) await tombstonesForMissing(before)
  })
  forgetSyncProgress()
  // il backup è stato fatto quando è stato esportato: il promemoria riparte da lì
  if (backup.exportedAt) await setSetting('general', { lastBackupAt: backup.exportedAt })
}

/** Cancella tutto e rimette i dati iniziali (come al primo avvio). */
export async function clearAllData(opts: ReplaceOptions = {}) {
  await db.transaction('rw', db.tables, async (tx) => {
    if (!opts.everywhere) markRaw(tx)
    const before = opts.everywhere ? await listRecords() : []
    for (const t of db.tables) await t.clear()
    await seedDatabase(db)
    if (opts.everywhere) await tombstonesForMissing(before)
  })
  forgetSyncProgress()
}

/** Segna un backup appena esportato (azzera anche il promemoria). */
export async function markBackupDone(at = nowIso()) {
  await setSetting('general', { lastBackupAt: at, lastBackupReminder: at })
}

// ---------- Promemoria settimanale ----------

export const BACKUP_REMINDER_DAYS = 7
const DAY_MS = 86_400_000

const daysSince = (iso: string | null, now: Date) =>
  iso ? (now.getTime() - new Date(iso).getTime()) / DAY_MS : Infinity

/**
 * Il promemoria compare se l'ultimo backup ha più di 7 giorni (o non c'è mai stato)
 * e non è già stato mostrato/rimandato negli ultimi 7 giorni. Al primo avvio
 * `lastBackupReminder` è null: si inizializza senza mostrare niente.
 */
export function backupReminderDue(
  general: Pick<SettingsMap['general'], 'lastBackupAt' | 'lastBackupReminder'>,
  now: Date = new Date(),
) {
  if (general.lastBackupReminder == null) return false
  return (
    daysSince(general.lastBackupAt, now) >= BACKUP_REMINDER_DAYS &&
    daysSince(general.lastBackupReminder, now) >= BACKUP_REMINDER_DAYS
  )
}

/** Primo avvio: fa partire il conto dei 7 giorni. */
export async function initBackupReminder() {
  const g = await getSetting('general')
  if (g.lastBackupReminder == null) await setSetting('general', { lastBackupReminder: nowIso() })
}

export const snoozeBackupReminder = () => setSetting('general', { lastBackupReminder: nowIso() })
