/**
 * Design tokens: unica fonte di verità per i colori dell'app.
 * Ogni token diventa una variabile CSS `--ul-<nome>` impostata su <html>
 * e mappata in Tailwind (`bg-surface`, `text-muted`, …) in `index.css`.
 * Nessun componente deve usare colori scritti a mano.
 */

export const BASE_TOKENS = [
  'bg',
  'surface',
  'surface-muted',
  'surface-strong',
  'on-strong',
  'text',
  'text-muted',
  'border',
  'accent',
  'on-accent',
  'success',
  'warning',
  'danger',
] as const

export const SECTION_TOKENS = [
  'personale',
  'fitness',
  'money',
  'sonno',
  'obiettivi',
  'checkin',
  'calendario',
] as const

export type BaseToken = (typeof BASE_TOKENS)[number]
export type SectionToken = (typeof SECTION_TOKENS)[number]
export type Token = BaseToken | SectionToken
export type Palette = Record<Token, string>
export type ColorMode = 'light' | 'dark'

export const TOKEN_LABELS: Record<Token, string> = {
  bg: 'Sfondo',
  surface: 'Card',
  'surface-muted': 'Card incassata',
  'surface-strong': 'Card scura / sidebar',
  'on-strong': 'Testo su card scura',
  text: 'Testo',
  'text-muted': 'Testo secondario',
  border: 'Bordi',
  accent: 'Colore principale',
  'on-accent': 'Testo su colore principale',
  success: 'Successo',
  warning: 'Attenzione',
  danger: 'Errore',
  personale: 'Personale',
  fitness: 'Fitness',
  money: 'Money',
  sonno: 'Sonno',
  obiettivi: 'Obiettivi',
  checkin: 'Check-in',
  calendario: 'Calendario',
}

/** Tema "UrLife": chiaro ispirato agli Screen 1–2, scuro ispirato allo Screen 3. */
export const DEFAULT_PALETTES: Record<ColorMode, Palette> = {
  light: {
    bg: '#EBEBEB',
    surface: '#FFFFFF',
    'surface-muted': '#E1E1E1',
    'surface-strong': '#2C2C2C',
    'on-strong': '#F5F5F5',
    text: '#151515',
    'text-muted': '#6E6E6E',
    border: '#D6D6D6',
    accent: '#E5603D',
    'on-accent': '#FFFFFF',
    success: '#2E9E68',
    warning: '#D99A14',
    danger: '#DC4438',
    personale: '#F08A4B',
    fitness: '#E5603D',
    money: '#2E9E68',
    sonno: '#5B63D9',
    obiettivi: '#1E8597',
    checkin: '#B456C9',
    calendario: '#3F7FE8',
  },
  dark: {
    bg: '#0A0F1E',
    surface: '#141A2C',
    'surface-muted': '#0F1424',
    'surface-strong': '#1E2640',
    'on-strong': '#F1F3F9',
    text: '#F1F3F9',
    'text-muted': '#8E95AB',
    border: '#252D45',
    accent: '#F06C48',
    'on-accent': '#FFFFFF',
    success: '#3CC486',
    warning: '#F0B23A',
    danger: '#F2594C',
    personale: '#F5A06A',
    fitness: '#F06C48',
    money: '#3CC486',
    sonno: '#7F88F2',
    obiettivi: '#3BB3C6',
    checkin: '#CE7EE0',
    calendario: '#6EA1F5',
  },
}

export const cssVarName = (token: Token) => `--ul-${token}`

/** Riferimento da usare in Recharts/SVG: `fill={tokenVar('accent')}`. */
export const tokenVar = (token: Token) => `var(${cssVarName(token)})`

export function applyPalette(palette: Palette, el: HTMLElement = document.documentElement) {
  for (const [token, value] of Object.entries(palette)) {
    el.style.setProperty(cssVarName(token as Token), value)
  }
}
