import type { Palette, Token } from './tokens'

/** Colore esadecimale #RRGGBB (6 cifre). */
export const HEX_RE = /^#[0-9a-f]{6}$/i

/** "#abc" / "abc123" / " #ABC123 " → "#ABC123"; null se non è un colore valido. */
export function normalizeHex(input: string): string | null {
  let s = input.trim()
  if (!s.startsWith('#')) s = `#${s}`
  if (/^#[0-9a-f]{3}$/i.test(s)) s = `#${s[1]}${s[1]}${s[2]}${s[2]}${s[3]}${s[3]}`
  return HEX_RE.test(s) ? s.toUpperCase() : null
}

function channel(v: number) {
  const c = v / 255
  return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
}

/** Luminanza relativa WCAG 2.x (0 = nero, 1 = bianco). */
export function luminance(hex: string): number {
  const h = normalizeHex(hex) ?? '#000000'
  const r = parseInt(h.slice(1, 3), 16)
  const g = parseInt(h.slice(3, 5), 16)
  const b = parseInt(h.slice(5, 7), 16)
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b)
}

/** Rapporto di contrasto WCAG tra due colori (1..21). */
export function contrastRatio(a: string, b: string): number {
  const la = luminance(a)
  const lb = luminance(b)
  const [hi, lo] = la > lb ? [la, lb] : [lb, la]
  return (hi + 0.05) / (lo + 0.05)
}

export interface ContrastCheck {
  id: string
  label: string
  fg: Token
  bg: Token
  /** Minimo richiesto: 4,5 per il testo normale, 3 per testo grande/in grassetto ed elementi grafici. */
  min: number
}

/** Le coppie testo/sfondo che contano davvero nell'interfaccia. */
export const CONTRAST_CHECKS: ContrastCheck[] = [
  { id: 'text-bg', label: 'Testo sullo sfondo', fg: 'text', bg: 'bg', min: 4.5 },
  { id: 'text-surface', label: 'Testo sulle card', fg: 'text', bg: 'surface', min: 4.5 },
  {
    id: 'text-muted',
    label: 'Testo sulle card incassate',
    fg: 'text',
    bg: 'surface-muted',
    min: 4.5,
  },
  {
    id: 'muted-surface',
    label: 'Testo secondario sulle card',
    fg: 'text-muted',
    bg: 'surface',
    min: 3,
  },
  {
    id: 'strong',
    label: 'Testo sulle card scure',
    fg: 'on-strong',
    bg: 'surface-strong',
    min: 4.5,
  },
  {
    id: 'on-accent',
    label: 'Testo sui pulsanti principali',
    fg: 'on-accent',
    bg: 'accent',
    min: 3,
  },
  {
    id: 'accent-surface',
    label: 'Colore principale sulle card',
    fg: 'accent',
    bg: 'surface',
    min: 3,
  },
]

export interface ContrastResult extends ContrastCheck {
  ratio: number
  ok: boolean
}

export function checkContrast(palette: Palette): ContrastResult[] {
  return CONTRAST_CHECKS.map((c) => {
    const ratio = contrastRatio(palette[c.fg], palette[c.bg])
    // arrotondo come lo mostro (4,49 → "4,5" non deve risultare "basso")
    return { ...c, ratio, ok: Math.round(ratio * 10) / 10 >= c.min }
  })
}

/** "4,5:1" */
export const formatRatio = (r: number) =>
  `${(Math.round(r * 10) / 10).toLocaleString('it-IT', { maximumFractionDigits: 1 })}:1`
