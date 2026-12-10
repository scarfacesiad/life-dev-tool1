import type { SettingRecord } from '@/db/types'

const ms = (iso: string | undefined) => {
  const t = iso ? Date.parse(iso) : NaN
  return Number.isNaN(t) ? -Infinity : t
}
const json = (v: unknown) => JSON.stringify(v ?? null)

type Obj = Record<string, unknown>
const asObj = (v: unknown): Obj =>
  v && typeof v === 'object' && !Array.isArray(v) ? (v as Obj) : {}

/**
 * Unisce due versioni di un'impostazione campo per campo: per ogni campo vince quello modificato
 * più di recente (`fields`). Così il nome cambiato sul PC e l'orario del check-in cambiato sul
 * telefono restano entrambi. Campi senza data (es. scritti dal service worker) contano come vecchi.
 *
 * - `sameAsRemote`: il risultato coincide con il server (niente da inviare);
 * - `sameAsLocal`: niente da scrivere in locale.
 * Se il risultato è diverso dal server riceve un `updatedAt` nuovo, più recente di entrambi,
 * così il server lo accetta e lo passa agli altri dispositivi.
 */
export function mergeSettingRecords(
  local: SettingRecord | undefined,
  remote: SettingRecord,
  nowMs: number,
): { record: SettingRecord; sameAsLocal: boolean; sameAsRemote: boolean } {
  if (!local) return { record: remote, sameAsLocal: false, sameAsRemote: true }

  const lv = asObj(local.value)
  const rv = asObj(remote.value)
  const lf = local.fields ?? {}
  const rf = remote.fields ?? {}
  const localNewer = ms(local.updatedAt) > ms(remote.updatedAt)

  const value: Obj = {}
  const fields: Record<string, string> = {}
  for (const key of new Set([...Object.keys(lv), ...Object.keys(rv)])) {
    const inL = key in lv
    const inR = key in rv
    const tl = ms(lf[key])
    const tr = ms(rf[key])
    let useLocal: boolean
    if (!inR) useLocal = true
    else if (!inL) useLocal = false
    else if (tl !== tr) useLocal = tl > tr
    else if (ms(local.updatedAt) !== ms(remote.updatedAt)) useLocal = localNewer
    else useLocal = json(lv[key]) > json(rv[key]) // stessa ora: scelta fissa, uguale ovunque
    value[key] = useLocal ? lv[key] : rv[key]
    const t = Math.max(tl, tr)
    if (t > -Infinity) fields[key] = (tl >= tr ? lf[key] : rf[key])!
  }

  if (json(value) === json(rv)) {
    return {
      record: { ...remote, fields },
      sameAsRemote: true,
      sameAsLocal: json(value) === json(lv),
    }
  }
  const updatedAt = new Date(
    Math.max(nowMs, ms(remote.updatedAt) + 1, ms(local.updatedAt)),
  ).toISOString()
  return {
    record: { key: remote.key, value, fields, updatedAt },
    sameAsRemote: false,
    sameAsLocal: false,
  }
}
