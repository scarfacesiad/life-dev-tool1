import { db } from '@/db/db'
import { repos } from '@/db/repo'
import { getSetting, setSetting } from '@/db/settings'
import { DEFAULT_THEME_SETTINGS } from '@/theme/themeSettings'
import {
  backupReminderDue,
  buildBackup,
  clearAllData,
  parseBackup,
  parseBackupText,
  restoreBackup,
} from './backup'

beforeEach(async () => {
  await db.delete()
  await db.open()
})

test('esporta, cancella tutto, importa: i dati tornano uguali', async () => {
  await repos.runs.add({ day: '2026-12-09', km: 5.3, durationSec: 1800, notes: 'parco' })
  const cat = (await db.moneyCategories.toArray())[0]
  await repos.transactions.add({
    type: cat.type,
    amount: 1250,
    day: '2026-12-10',
    categoryId: cat.id,
    description: 'Monster',
    descriptionKey: 'monster',
    recurringId: null,
  })
  await setSetting('general', { greetingName: 'Marco' })
  const theme = { ...DEFAULT_THEME_SETTINGS, mode: 'dark' as const }

  const backup = await buildBackup(theme)
  const json = JSON.parse(JSON.stringify(backup))

  await clearAllData()
  expect(await db.runs.count()).toBe(0)
  expect(await db.transactions.count()).toBe(0)
  // dopo la cancellazione l'app riparte coi dati iniziali
  expect(await db.moneyCategories.count()).toBe(12)
  expect((await getSetting('general')).greetingName).toBe('')

  const parsed = parseBackup(json)
  expect(parsed.ok).toBe(true)
  if (!parsed.ok) return
  expect(parsed.counts.runs).toBe(1)
  expect(parsed.backup.theme?.mode).toBe('dark')
  await restoreBackup(parsed.backup)

  expect((await db.runs.toArray())[0].notes).toBe('parco')
  expect((await db.transactions.toArray())[0].description).toBe('Monster')
  expect(await db.moneyCategories.count()).toBe(12)
  // le categorie hanno gli stessi id di prima (niente doppioni dal seed)
  expect(await db.moneyCategories.get(cat.id)).toBeTruthy()
  const general = await getSetting('general')
  expect(general.greetingName).toBe('Marco')
  expect(general.lastBackupAt).toBe(backup.exportedAt)
})

test('rifiuta file che non sono backup validi', () => {
  expect(parseBackupText('non json').ok).toBe(false)
  expect(parseBackup({ kind: 'urlife-theme' }).ok).toBe(false)
  expect(parseBackup({ kind: 'urlife-backup', version: 99, tables: {} }).ok).toBe(false)
  expect(parseBackup({ kind: 'urlife-backup', version: 1, tables: { runs: 'x' } }).ok).toBe(false)
  expect(parseBackup({ kind: 'urlife-backup', version: 1, tables: { runs: [{ km: 3 }] } }).ok).toBe(
    false,
  )
  // vuoto
  expect(parseBackup({ kind: 'urlife-backup', version: 1, tables: {} }).ok).toBe(false)
  // due notti nello stesso giorno
  const night = (id: string) => ({ id, day: '2026-12-01' })
  const r = parseBackup({
    kind: 'urlife-backup',
    version: 1,
    tables: { settings: [{ key: 'general', value: {} }], sleepEntries: [night('a'), night('b')] },
  })
  expect(r.ok).toBe(false)
})

test('ignora le tabelle sconosciute e valida il tema', () => {
  const r = parseBackup({
    kind: 'urlife-backup',
    version: 1,
    tables: { settings: [{ key: 'general', value: {} }], futura: [{ id: 'x' }] },
    theme: { mode: 'boh', palettes: { light: { accent: '#000000' } } },
  })
  expect(r.ok).toBe(true)
  if (!r.ok) return
  expect(r.unknownTables).toEqual(['futura'])
  expect(r.backup.tables.runs).toEqual([])
  expect(r.backup.theme?.mode).toBe('light')
  expect(r.backup.theme?.palettes.light.accent).toBe('#000000')
})

test('un import non valido a metà non cambia niente', async () => {
  const before = await db.addictions.count()
  const backup = await buildBackup(DEFAULT_THEME_SETTINGS)
  // due check-in nello stesso giorno violano l'indice unico: bulkAdd fallisce a metà
  backup.tables.checkins = [
    { id: 'a', day: '2026-12-01' },
    { id: 'b', day: '2026-12-01' },
  ]
  await expect(restoreBackup(backup)).rejects.toBeTruthy()
  expect(await db.addictions.count()).toBe(before)
})

test('promemoria settimanale del backup', () => {
  const now = new Date('2026-12-10T12:00:00Z')
  // primo avvio: non si mostra
  expect(backupReminderDue({ lastBackupAt: null, lastBackupReminder: null }, now)).toBe(false)
  // mai fatto, conto partito 8 giorni fa
  expect(
    backupReminderDue({ lastBackupAt: null, lastBackupReminder: '2026-12-02T12:00:00Z' }, now),
  ).toBe(true)
  // rimandato 3 giorni fa
  expect(
    backupReminderDue({ lastBackupAt: null, lastBackupReminder: '2026-12-07T12:00:00Z' }, now),
  ).toBe(false)
  // backup fatto 2 giorni fa
  expect(
    backupReminderDue(
      { lastBackupAt: '2026-12-08T12:00:00Z', lastBackupReminder: '2026-11-01T12:00:00Z' },
      now,
    ),
  ).toBe(false)
})
