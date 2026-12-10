export type Tone = 'ok' | 'warn' | 'over'

/** Soglia standard dell'app: giallo dall'80%, rosso oltre il 100%. */
export const WARN_RATIO = 0.8

/**
 * Stato di un valore rispetto a un limite (es. dipendenze, tetto uscite).
 * `strictOver`: se true è rosso solo oltre il limite (dipendenze), altrimenti anche al 100% (tetto spese).
 */
export function limitTone(value: number, limit: number | null | undefined, strictOver = true): Tone {
  if (!limit || limit <= 0) return 'ok'
  const r = value / limit
  if (strictOver ? r > 1 : r >= 1) return 'over'
  if (r >= WARN_RATIO) return 'warn'
  return 'ok'
}

export const toneColorClass: Record<Tone, string> = {
  ok: 'bg-success',
  warn: 'bg-warning',
  over: 'bg-danger',
}

export const toneTextClass: Record<Tone, string> = {
  ok: 'text-success',
  warn: 'text-warning',
  over: 'text-danger',
}
