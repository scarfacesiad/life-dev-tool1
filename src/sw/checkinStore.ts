/**
 * Lettura minima del database `urlife` dal service worker, con IndexedDB "grezzo" (niente Dexie,
 * per tenere piccolo il service worker). Legge le impostazioni del check-in e scrive solo
 * `lastNotifiedDay`.
 */
import type { CheckinNotifyState } from '../features/checkin/notifyLogic'

const DB_NAME = 'urlife'

/** Apre il database solo se esiste già: se non c'è (app mai aperta) non va creato vuoto. */
function openExisting(): Promise<IDBDatabase | null> {
  return new Promise((resolve) => {
    const req = indexedDB.open(DB_NAME)
    // il database non esisteva: annullando la creazione la richiesta finisce in onerror
    req.onupgradeneeded = () => req.transaction?.abort()
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => resolve(null)
    req.onblocked = () => resolve(null)
  })
}

const done = <T>(req: IDBRequest<T>) =>
  new Promise<T>((resolve, reject) => {
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })

interface SettingRow {
  key: string
  value: Record<string, unknown>
  updatedAt: string
}

export interface CheckinSnapshot {
  state: CheckinNotifyState
  isDone: (day: string) => boolean
  /** Segna il giorno come notificato (non tocca le altre impostazioni del check-in). */
  markNotified: (day: string) => Promise<void>
}

export async function readCheckinSnapshot(day: (dayEndHour: number) => string) {
  const db = await openExisting()
  if (!db) return null
  try {
    const names = Array.from(db.objectStoreNames)
    if (!names.includes('settings') || !names.includes('checkins')) return null
    const tx = db.transaction(['settings', 'checkins'], 'readonly')
    const settings = tx.objectStore('settings')
    const checkin = (await done(settings.get('checkin'))) as SettingRow | undefined
    const general = (await done(settings.get('general'))) as SettingRow | undefined
    const dayEndHour = Number(general?.value?.dayEndHour ?? 4)
    const today = day(dayEndHour)
    const row = (await done(tx.objectStore('checkins').index('day').get(today))) as
      { completedAt?: string | null } | undefined
    const v = checkin?.value ?? {}
    const snapshot: CheckinSnapshot = {
      state: {
        enabled: v.notificationsEnabled === true,
        time: typeof v.time === 'string' ? v.time : '21:00',
        dayEndHour,
        lastNotifiedDay: typeof v.lastNotifiedDay === 'string' ? v.lastNotifiedDay : null,
      },
      isDone: (d) => d === today && !!row?.completedAt,
      markNotified: async (d) => {
        const db2 = await openExisting()
        if (!db2) return
        try {
          const store = db2.transaction('settings', 'readwrite').objectStore('settings')
          const cur = (await done(store.get('checkin'))) as SettingRow | undefined
          await done(
            store.put({
              key: 'checkin',
              value: { ...(cur?.value ?? {}), lastNotifiedDay: d },
              updatedAt: new Date().toISOString(),
            }),
          )
        } finally {
          db2.close()
        }
      },
    }
    return snapshot
  } finally {
    db.close()
  }
}
