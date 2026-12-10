import { UrLifeDB } from '@/db/db'
import { createRepo } from '@/db/repo'
import { rawTransaction } from '@/db/stamp'
import type { SyncCursor } from './engine'
import { createSyncEngine, type Remote, type RemoteRow } from './engine'
import { mergeSettingRecords } from './mergeSettings'

/** Server finto con le stesse regole di `supabase/schema.sql` (vince il più recente). */
function fakeServer() {
  const rows = new Map<string, RemoteRow>()
  let clock = Date.parse('2030-01-01T00:00:00Z')
  let offline = false
  const remote: Remote = {
    async upsert(batch) {
      if (offline) throw new TypeError('Failed to fetch')
      for (const r of batch) {
        const key = `${r.tbl}/${r.id}`
        const old = rows.get(key)
        if (old && Date.parse(r.updated_at) <= Date.parse(old.updated_at)) continue
        rows.set(key, { ...structuredClone(r), synced_at: new Date(++clock).toISOString() })
      }
    },
    async fetchSince(since, offset, limit) {
      if (offline) throw new TypeError('Failed to fetch')
      return [...rows.values()]
        .filter((r) => !since || Date.parse(r.synced_at!) >= Date.parse(since))
        .sort((a, b) => Date.parse(a.synced_at!) - Date.parse(b.synced_at!))
        .slice(offset, offset + limit)
        .map((r) => structuredClone(r))
    },
  }
  return {
    remote,
    rows,
    setOffline: (v: boolean) => (offline = v),
    live: (tbl: string) => [...rows.values()].filter((r) => r.tbl === tbl && !r.deleted),
  }
}

let n = 0
async function device(server: ReturnType<typeof fakeServer>, userId = 'u1') {
  const db = new UrLifeDB(`device-${++n}`)
  await db.open()
  let cursor: SyncCursor | null = null
  let theme = { value: { mode: 'light' } as unknown, updatedAt: '2000-01-01T00:00:00.000Z' }
  const engine = createSyncEngine({
    db,
    remote: server.remote,
    userId,
    cursors: { load: () => cursor && { ...cursor }, save: (c) => (cursor = { ...c }) },
    theme: {
      get: () => theme,
      applyRemote: (value, updatedAt) => (theme = { value, updatedAt }),
    },
  })
  return {
    db,
    engine,
    runs: createRepo(db.runs),
    checkins: createRepo(db.checkins),
    get theme() {
      return theme
    },
    setTheme: (value: unknown) => (theme = { value, updatedAt: new Date().toISOString() }),
  }
}

/** Come `repos.X.remove`, ma sul database del dispositivo. */
async function removeRun(d: { db: UrLifeDB }, id: string) {
  await d.db.transaction('rw', d.db.runs, d.db.tombstones, async () => {
    await d.db.runs.delete(id)
    await d.db.tombstones.put({ id, table: 'runs', deletedAt: new Date().toISOString() })
  })
}

const tick = () => new Promise((r) => setTimeout(r, 5))
const run = (km: number) => ({ day: '2026-12-01', km, durationSec: null, notes: '' })

describe('sync tra due dispositivi', () => {
  it('i dati iniziali uguali non si duplicano', async () => {
    const s = fakeServer()
    const pc = await device(s)
    const phone = await device(s)
    await pc.engine.sync()
    await phone.engine.sync()
    await pc.engine.sync()
    expect(await phone.db.moneyCategories.count()).toBe(12)
    expect(await pc.db.addictions.count()).toBe(4)
    expect(s.live('moneyCategories')).toHaveLength(12)
  })

  it('una modifica a un dato iniziale vince sulla copia "di fabbrica" dell’altro', async () => {
    const s = fakeServer()
    const pc = await device(s)
    await pc.db.moneyCategories.update('seed-money-expense-cibo', { name: 'Spesa' })
    await pc.engine.sync()
    const phone = await device(s) // installato dopo
    await phone.engine.sync()
    expect((await phone.db.moneyCategories.get('seed-money-expense-cibo'))?.name).toBe('Spesa')
    await pc.engine.sync()
    expect((await pc.db.moneyCategories.get('seed-money-expense-cibo'))?.name).toBe('Spesa')
  })

  it('creazione, modifica ed eliminazione arrivano all’altro dispositivo', async () => {
    const s = fakeServer()
    const pc = await device(s)
    const phone = await device(s)
    const r = await pc.runs.add(run(5))
    await pc.engine.sync()
    await phone.engine.sync()
    expect((await phone.db.runs.get(r.id))?.km).toBe(5)

    await tick()
    await phone.runs.update(r.id, { km: 8 })
    await phone.engine.sync()
    await pc.engine.sync()
    expect((await pc.db.runs.get(r.id))?.km).toBe(8)

    await tick()
    await removeRun(pc, r.id)
    await pc.engine.sync()
    await phone.engine.sync()
    expect(await phone.db.runs.get(r.id)).toBeUndefined()
    expect(s.rows.get(`runs/${r.id}`)?.deleted).toBe(true)
  })

  it('conflitto: vince la modifica più recente, anche se arriva dopo', async () => {
    const s = fakeServer()
    const pc = await device(s)
    const phone = await device(s)
    const r = await pc.runs.add(run(5))
    await pc.engine.sync()
    await phone.engine.sync()

    // il telefono è offline e modifica per primo, il PC modifica dopo
    await tick()
    await phone.runs.update(r.id, { km: 6 })
    await tick()
    await pc.runs.update(r.id, { km: 7 })
    await pc.engine.sync()
    await phone.engine.sync() // torna online: la sua versione è più vecchia
    await pc.engine.sync()
    expect((await phone.db.runs.get(r.id))?.km).toBe(7)
    expect((await pc.db.runs.get(r.id))?.km).toBe(7)
  })

  it('modifica dopo l’eliminazione: il record torna; eliminazione dopo la modifica: sparisce', async () => {
    const s = fakeServer()
    const pc = await device(s)
    const phone = await device(s)
    const a = await pc.runs.add(run(1))
    const b = await pc.runs.add(run(2))
    await pc.engine.sync()
    await phone.engine.sync()

    await tick()
    await removeRun(pc, a.id) // prima
    await phone.runs.update(b.id, { km: 22 }) // prima
    await tick()
    await phone.runs.update(a.id, { km: 11 }) // dopo l'eliminazione
    await removeRun(pc, b.id) // dopo la modifica
    await pc.engine.sync()
    await phone.engine.sync()
    await pc.engine.sync()
    for (const d of [pc, phone]) {
      expect((await d.db.runs.get(a.id))?.km).toBe(11)
      expect(await d.db.runs.get(b.id)).toBeUndefined()
    }
  })

  it('"Annulla" di un’eliminazione già inviata fa tornare il record ovunque', async () => {
    const s = fakeServer()
    const pc = await device(s)
    const phone = await device(s)
    const r = await pc.runs.add(run(3))
    await pc.engine.sync()
    await phone.engine.sync()
    await tick()
    await removeRun(pc, r.id)
    await pc.engine.sync()
    await phone.engine.sync()
    expect(await phone.db.runs.get(r.id)).toBeUndefined()

    await tick()
    // come fanno gli "Annulla": rimette la copia vecchia e toglie il tombstone
    await pc.db.transaction('rw', pc.db.runs, pc.db.tombstones, async () => {
      await pc.db.runs.put(r)
      await pc.db.tombstones.delete(r.id)
    })
    await pc.engine.sync()
    await phone.engine.sync()
    expect((await phone.db.runs.get(r.id))?.km).toBe(3)
  })

  it('niente ping-pong: un giro senza modifiche non invia niente', async () => {
    const s = fakeServer()
    const pc = await device(s)
    const phone = await device(s)
    await pc.runs.add(run(4))
    await pc.engine.sync()
    await phone.engine.sync()
    expect(await pc.engine.sync()).toMatchObject({ pulled: 0, pushed: 0 })
    expect(await phone.engine.sync()).toMatchObject({ pulled: 0, pushed: 0 })
  })

  it('offline: le modifiche aspettano e partono al ritorno', async () => {
    const s = fakeServer()
    const pc = await device(s)
    await pc.engine.sync()
    s.setOffline(true)
    const r = await pc.runs.add(run(9))
    await expect(pc.engine.sync()).rejects.toThrow()
    s.setOffline(false)
    await pc.engine.sync()
    expect((s.rows.get(`runs/${r.id}`)?.data as { km: number }).km).toBe(9)
  })

  it('un solo check-in per giorno: resta il più recente', async () => {
    const s = fakeServer()
    const pc = await device(s)
    const phone = await device(s)
    await pc.engine.sync()
    await phone.engine.sync()
    const checkin = { day: '2026-12-10', answers: {}, completedAt: null }
    const old = await pc.checkins.add(checkin as never)
    await tick()
    const recent = await phone.checkins.add(checkin as never)
    await pc.engine.sync()
    await phone.engine.sync()
    await pc.engine.sync()
    for (const d of [pc, phone]) {
      const list = await d.db.checkins.where('day').equals('2026-12-10').toArray()
      expect(list.map((c) => c.id)).toEqual([recent.id])
    }
    expect(s.rows.get(`checkins/${old.id}`)?.deleted).toBe(true)
  })

  it('impostazioni unite campo per campo', async () => {
    const s = fakeServer()
    const pc = await device(s)
    const phone = await device(s)
    await pc.engine.sync()
    await phone.engine.sync()
    const general = {
      dayEndHour: 4,
      greetingName: '',
      lastBackupReminder: null,
      lastBackupAt: null,
    }
    await pc.db.settings.put({ key: 'general', value: general, updatedAt: '' })
    await phone.db.settings.put({ key: 'general', value: general, updatedAt: '' })
    await pc.engine.sync()
    await phone.engine.sync()

    await tick()
    const pg = (await pc.db.settings.get('general'))!
    await pc.db.settings.put({ ...pg, value: { ...(pg.value as object), greetingName: 'Hamza' } })
    await tick()
    const ph = (await phone.db.settings.get('general'))!
    await phone.db.settings.put({ ...ph, value: { ...(ph.value as object), dayEndHour: 5 } })

    await pc.engine.sync()
    await phone.engine.sync()
    await pc.engine.sync()
    for (const d of [pc, phone])
      expect((await d.db.settings.get('general'))?.value).toMatchObject({
        greetingName: 'Hamza',
        dayEndHour: 5,
      })
    expect(await pc.engine.sync()).toMatchObject({ pulled: 0, pushed: 0 })
  })

  it('il tema scelto su un dispositivo arriva all’altro', async () => {
    const s = fakeServer()
    const pc = await device(s)
    const phone = await device(s)
    pc.setTheme({ mode: 'dark' })
    await pc.engine.sync()
    await phone.engine.sync()
    expect(phone.theme.value).toEqual({ mode: 'dark' })
    // il tema "di fabbrica" del telefono non ha sovrascritto quello del PC
    expect((s.rows.get('theme/theme')?.data as { value: unknown }).value).toEqual({ mode: 'dark' })
  })

  it('cambio di account sullo stesso dispositivo: si riparte da zero', async () => {
    const s = fakeServer()
    const pc = await device(s)
    await pc.runs.add(run(1))
    await pc.engine.sync()
    const other = fakeServer() // il database dell'altro account è vuoto
    let saved: SyncCursor | null = null
    const engine2 = createSyncEngine({
      db: pc.db,
      remote: other.remote,
      userId: 'u2',
      cursors: {
        load: () => ({ userId: 'u1', lastPushAt: new Date().toISOString(), lastPullAt: null }),
        save: (c) => (saved = c),
      },
    })
    await engine2.sync()
    expect(other.live('runs')).toHaveLength(1)
    expect(other.live('moneyCategories')).toHaveLength(12)
    expect(saved!.userId).toBe('u2')
  })

  it('le righe scaricate non vengono "timbrate" come modifiche locali', async () => {
    const s = fakeServer()
    const pc = await device(s)
    const r = await pc.runs.add(run(2))
    await pc.engine.sync()
    const phone = await device(s)
    await phone.engine.sync()
    expect((await phone.db.runs.get(r.id))?.updatedAt).toBe((await pc.db.runs.get(r.id))?.updatedAt)
    // e una scrittura raw locale non cambia la data
    await rawTransaction(phone.db, async () => {
      await phone.db.runs.update(r.id, { notes: 'x' })
    })
    expect((await phone.db.runs.get(r.id))?.updatedAt).toBe((await pc.db.runs.get(r.id))?.updatedAt)
  })

  it('il primo giro con un account è un "primo collegamento", i successivi no', async () => {
    const s = fakeServer()
    const pc = await device(s)
    await pc.runs.add(run(3))
    const first = await pc.engine.sync()
    expect(first.firstLink).toBe(true)
    expect(first.pushed).toBeGreaterThan(0)
    await pc.runs.add(run(4))
    const second = await pc.engine.sync()
    expect(second).toMatchObject({ firstLink: false, pushed: 1 })
    // il telefono che arriva dopo scarica i dati del PC
    const phone = await device(s)
    const linked = await phone.engine.sync()
    expect(linked.firstLink).toBe(true)
    expect(linked.pulled).toBeGreaterThanOrEqual(2)
  })

  it('riconosce le righe di Realtime che conosce già (appena inviate o scaricate)', async () => {
    const s = fakeServer()
    const pc = await device(s)
    const phone = await device(s)
    const r = await pc.runs.add(run(5))
    await pc.engine.sync()
    const row = s.rows.get(`runs/${r.id}`)!
    expect(pc.engine.knows(row)).toBe(true)
    expect(phone.engine.knows(row)).toBe(false)
    await phone.engine.sync()
    expect(phone.engine.knows(row)).toBe(true)
    // una modifica fatta sul telefono è nuova per il PC
    await phone.runs.update(r.id, { km: 6 })
    await phone.engine.sync()
    expect(pc.engine.knows(s.rows.get(`runs/${r.id}`)!)).toBe(false)
    // eliminazioni
    await removeRun(pc, r.id)
    await pc.engine.sync()
    expect(pc.engine.knows(s.rows.get(`runs/${r.id}`)!)).toBe(true)
  })

  it('toglie dal dispositivo le eliminazioni vecchie già inviate', async () => {
    const s = fakeServer()
    const pc = await device(s)
    const old = new Date(Date.now() - 120 * 86_400_000).toISOString()
    const recent = new Date(Date.now() - 86_400_000).toISOString()
    await pc.db.tombstones.bulkPut([
      { id: 'old', table: 'runs', deletedAt: old },
      { id: 'recent', table: 'runs', deletedAt: recent },
    ])
    await pc.engine.sync()
    // inviate entrambe al server; sul dispositivo resta solo la recente
    expect(s.rows.get('runs/old')?.deleted).toBe(true)
    expect(s.rows.get('runs/recent')?.deleted).toBe(true)
    expect((await pc.db.tombstones.toArray()).map((t) => t.id)).toEqual(['recent'])
    // un dispositivo nuovo la scarica e non la tiene (è già sul server); la recente sì
    const phone = await device(s)
    await phone.engine.sync()
    expect((await phone.db.tombstones.toArray()).map((t) => t.id)).toEqual(['recent'])
    expect(s.rows.get('runs/old')?.deleted).toBe(true)
  })

  it('invio fallito a metà giro: le righe vengono rimandate al giro dopo', async () => {
    const s = fakeServer()
    const pc = await device(s)
    await pc.engine.sync()
    const r = await pc.runs.add(run(7))
    const upsert = s.remote.upsert
    s.remote.upsert = async () => {
      throw new Error('500')
    }
    await expect(pc.engine.sync()).rejects.toThrow('500')
    expect(
      pc.engine.knows({ tbl: 'runs', id: r.id, updated_at: r.updatedAt, deleted: false }),
    ).toBe(false)
    s.remote.upsert = upsert
    await pc.engine.sync()
    expect(s.live('runs').map((x) => x.id)).toContain(r.id)
  })

  it('senza invio riuscito le eliminazioni restano', async () => {
    const s = fakeServer()
    const pc = await device(s)
    const old = new Date(Date.now() - 120 * 86_400_000).toISOString()
    await pc.db.tombstones.put({ id: 'old', table: 'runs', deletedAt: old })
    s.setOffline(true)
    await expect(pc.engine.sync()).rejects.toThrow()
    expect(await pc.db.tombstones.get('old')).toBeTruthy()
  })
})

describe('mergeSettingRecords', () => {
  const T = (m: number) => new Date(Date.UTC(2026, 0, 1, 0, m)).toISOString()
  it('per ogni campo vince il più recente', () => {
    const local = {
      key: 'k',
      value: { a: 1, b: 1 },
      fields: { a: T(5), b: T(1) },
      updatedAt: T(5),
    }
    const remote = {
      key: 'k',
      value: { a: 2, b: 2, c: 2 },
      fields: { a: T(1), b: T(6) },
      updatedAt: T(6),
    }
    const m = mergeSettingRecords(local, remote, Date.parse(T(10)))
    expect(m.record.value).toEqual({ a: 1, b: 2, c: 2 })
    expect(m.sameAsRemote).toBe(false)
    expect(m.record.updatedAt).toBe(T(10))
    expect(m.record.fields).toEqual({ a: T(5), b: T(6) })
  })

  it('uguale al server: niente da inviare', () => {
    const rec = { key: 'k', value: { a: 1 }, fields: { a: T(1) }, updatedAt: T(1) }
    const m = mergeSettingRecords({ ...rec, updatedAt: T(0) }, rec, 0)
    expect(m).toMatchObject({ sameAsRemote: true, sameAsLocal: true })
    expect(mergeSettingRecords(undefined, rec, 0).sameAsLocal).toBe(false)
  })
})
