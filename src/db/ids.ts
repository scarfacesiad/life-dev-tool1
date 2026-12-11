export const newId = (): string =>
  typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
        const r = (Math.random() * 16) | 0
        return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16)
      })

export const nowIso = () => new Date().toISOString()

/**
 * `updatedAt` dei dati iniziali (seed): il più vecchio possibile, così qualunque modifica fatta
 * su un dispositivo vince sulla copia "di fabbrica" di un altro dispositivo durante la sync.
 */
export const SEED_UPDATED_AT = '2000-01-01T00:00:00.000Z'
