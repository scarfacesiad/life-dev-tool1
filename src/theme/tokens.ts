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

/** Colori degli orizzonti degli obiettivi (breve / medio / lungo termine). */
export const HORIZON_TOKENS = ['horizon-short', 'horizon-medium', 'horizon-long'] as const

/** Colori delle serie nei grafici con più linee (check-in, macro). Ordine fisso. */
export const SERIES_TOKENS = ['series-1', 'series-2', 'series-3', 'series-4', 'series-5'] as const

export type BaseToken = (typeof BASE_TOKENS)[number]
export type SectionToken = (typeof SECTION_TOKENS)[number]
export type HorizonToken = (typeof HORIZON_TOKENS)[number]
export type SeriesToken = (typeof SERIES_TOKENS)[number]
export type Token = BaseToken | SectionToken | HorizonToken | SeriesToken

export const ALL_TOKENS: readonly Token[] = [
  ...BASE_TOKENS,
  ...SECTION_TOKENS,
  ...HORIZON_TOKENS,
  ...SERIES_TOKENS,
]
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
  'horizon-short': 'Breve termine',
  'horizon-medium': 'Medio termine',
  'horizon-long': 'Lungo termine',
  'series-1': 'Serie 1',
  'series-2': 'Serie 2',
  'series-3': 'Serie 3',
  'series-4': 'Serie 4',
  'series-5': 'Serie 5',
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
    'text-muted': '#5E5E5E',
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
    'horizon-short': '#E5603D',
    'horizon-medium': '#D99A14',
    'horizon-long': '#5B63D9',
    // serie validate con lo script della skill dataviz su #FFFFFF
    'series-1': '#B456C9',
    'series-2': '#F47230',
    'series-3': '#00B894',
    'series-4': '#257DE0',
    'series-5': '#EC4647',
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
    'horizon-short': '#F06C48',
    'horizon-medium': '#F0B23A',
    'horizon-long': '#7F88F2',
    // serie validate con lo script della skill dataviz su #141A2C
    'series-1': '#B866D0',
    'series-2': '#E76624',
    'series-3': '#00A888',
    'series-4': '#338CED',
    'series-5': '#EB6263',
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
