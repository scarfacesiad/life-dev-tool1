import { useLiveQuery } from 'dexie-react-hooks'
import { db } from './db'
import { nowIso } from './ids'

/** Impostazioni tipizzate, salvate nella tabella `settings` (chiave → valore). */
export interface SettingsMap {
  general: {
    /** Ora di fine della giornata logica (0–12). */
    dayEndHour: number
    /** Nome nel saluto della Home (vuoto = nessun nome). */
    greetingName: string
    /** Ultimo promemoria di backup mostrato. */
    lastBackupReminder: string | null
    lastBackupAt: string | null
  }
  sleep: {
    targetBedtime: string // "23:30"
    targetWake: string // "07:30"
    targetHours: number
  }
  checkin: {
    time: string // "21:00"
    notificationsEnabled: boolean
    /** Ultimo giorno logico già notificato (o già ricordato in app): una notifica al giorno. */
    lastNotifiedDay: string | null
  }
  calendar: {
    addWorkoutsAutomatically: boolean
    defaultCategoryId: string | null
  }
  nutrition: {
    age: number | null
    sex: 'm' | 'f' | null
    heightCm: number | null
    activityFactor: number
    goalWeightKg: number | null
    goalDate: string | null
    deficitKcal: number
    manualTargetKcal: number | null
  }
  todo: {
    lastRecurrenceDay: string | null
  }
  alerts: {
    /** Tetti di spesa già notificati come superati: id obiettivo → mese. */
    capOver: Record<string, string>
  }
}

export type SettingKey = keyof SettingsMap

export const DEFAULT_SETTINGS: SettingsMap = {
  general: { dayEndHour: 4, greetingName: '', lastBackupReminder: null, lastBackupAt: null },
  sleep: { targetBedtime: '23:30', targetWake: '07:30', targetHours: 8 },
  checkin: { time: '21:00', notificationsEnabled: false, lastNotifiedDay: null },
  calendar: { addWorkoutsAutomatically: false, defaultCategoryId: null },
  nutrition: {
    age: null,
    sex: null,
    heightCm: null,
    activityFactor: 1.375,
    goalWeightKg: null,
    goalDate: null,
    deficitKcal: 450,
    manualTargetKcal: null,
  },
  todo: { lastRecurrenceDay: null },
  alerts: { capOver: {} },
}

export async function getSetting<K extends SettingKey>(key: K): Promise<SettingsMap[K]> {
  const rec = await db.settings.get(key)
  return { ...DEFAULT_SETTINGS[key], ...((rec?.value as Partial<SettingsMap[K]>) ?? {}) }
}

export async function setSetting<K extends SettingKey>(key: K, patch: Partial<SettingsMap[K]>) {
  const current = await getSetting(key)
  await db.settings.put({ key, value: { ...current, ...patch }, updatedAt: nowIso() })
}

/** Hook reattivo: restituisce sempre un valore (default finché carica). */
export function useSetting<K extends SettingKey>(key: K): SettingsMap[K] {
  return useLiveQuery(() => getSetting(key), [key]) ?? DEFAULT_SETTINGS[key]
}

/** Come useSetting ma `undefined` finché non è letto dal database (per inizializzare i campi). */
export function useSettingMaybe<K extends SettingKey>(key: K): SettingsMap[K] | undefined {
  return useLiveQuery(() => getSetting(key), [key])
}
