import type { Tone } from '@/lib/status'
import type { Token } from '@/theme/tokens'

/** Colore della barra del limite. */
export const LIMIT_TONE_TOKEN: Record<Tone, Token> = {
  ok: 'success',
  warn: 'warning',
  over: 'danger',
}

/** Sfondo e bordo della card in base al limite: gialla dall'80%, rossa oltre (decisione 14). */
export function cardToneStyle(tone: Tone): React.CSSProperties | undefined {
  if (tone === 'ok') return undefined
  const v = tone === 'warn' ? 'var(--ul-warning)' : 'var(--ul-danger)'
  return {
    background: `color-mix(in srgb, ${v} 16%, var(--ul-surface))`,
    boxShadow: `inset 0 0 0 2px color-mix(in srgb, ${v} 55%, transparent)`,
  }
}

/** Tempo del timer in corso: "4:05" o "1:02:30". */
export function formatElapsed(min: number) {
  const totalSec = Math.floor(min * 60)
  const h = Math.floor(totalSec / 3600)
  const m = Math.floor((totalSec % 3600) / 60)
  const s = totalSec % 60
  const mm = String(m).padStart(2, '0')
  const ss = String(s).padStart(2, '0')
  return h ? `${h}:${mm}:${ss}` : `${m}:${ss}`
}
