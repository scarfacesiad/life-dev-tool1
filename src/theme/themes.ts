import { newId } from '@/db/ids'
import { normalizeHex } from './contrast'
import { ALL_TOKENS, DEFAULT_PALETTES, type ColorMode, type Palette, type Token } from './tokens'
import {
  DEFAULT_THEME_ID,
  resolvePalette,
  type CustomTheme,
  type ThemePalettes,
  type ThemeSettings,
} from './themeSettings'

export interface ThemeDef {
  id: string
  name: string
  palettes: ThemePalettes
  builtIn: boolean
}

const MODES: ColorMode[] = ['light', 'dark']

/**
 * Temi predefiniti (decisione 54). Contengono solo i colori diversi da UrLife:
 * i colori delle sezioni e dei grafici restano quelli di UrLife, così i grafici
 * e le icone restano riconoscibili cambiando tema.
 */
export const PRESET_THEMES: ThemeDef[] = [
  { id: DEFAULT_THEME_ID, name: 'UrLife', builtIn: true, palettes: { light: {}, dark: {} } },
  {
    id: 'notte',
    name: 'Notte',
    builtIn: true,
    palettes: {
      light: {
        bg: '#E9EAF3',
        surface: '#FFFFFF',
        'surface-muted': '#DDDFEC',
        'surface-strong': '#22264A',
        'on-strong': '#F1F2FA',
        text: '#14162B',
        'text-muted': '#5F6383',
        border: '#D2D5E6',
        accent: '#5355D0',
        'on-accent': '#FFFFFF',
        'horizon-short': '#5355D0',
        'horizon-long': '#B456C9',
      },
      dark: {
        bg: '#07081A',
        surface: '#111329',
        'surface-muted': '#0C0E22',
        'surface-strong': '#1B1E3D',
        'on-strong': '#EEF0FF',
        text: '#EEF0FF',
        'text-muted': '#9095B8',
        border: '#23274A',
        accent: '#8B8CF5',
        'on-accent': '#0B0C1F',
        'horizon-short': '#8B8CF5',
        'horizon-long': '#CE7EE0',
      },
    },
  },
  {
    id: 'petrolio',
    name: 'Petrolio',
    builtIn: true,
    palettes: {
      light: {
        bg: '#E6EEEE',
        surface: '#FFFFFF',
        'surface-muted': '#D9E4E4',
        'surface-strong': '#133B40',
        'on-strong': '#EEF6F6',
        text: '#0F2224',
        'text-muted': '#557073',
        border: '#CCDBDB',
        accent: '#0E7C80',
        'on-accent': '#FFFFFF',
        'horizon-short': '#0E7C80',
      },
      dark: {
        bg: '#061416',
        surface: '#0D2225',
        'surface-muted': '#091A1C',
        'surface-strong': '#143236',
        'on-strong': '#E8F4F4',
        text: '#E8F4F4',
        'text-muted': '#86A3A6',
        border: '#1C3A3E',
        accent: '#2BB3AE',
        'on-accent': '#04211F',
        'horizon-short': '#2BB3AE',
      },
    },
  },
  {
    id: 'monocromo',
    name: 'Monocromo',
    builtIn: true,
    palettes: {
      light: {
        bg: '#EDEDED',
        surface: '#FFFFFF',
        'surface-muted': '#E3E3E3',
        'surface-strong': '#1A1A1A',
        'on-strong': '#F5F5F5',
        text: '#111111',
        'text-muted': '#666666',
        border: '#D4D4D4',
        accent: '#1A1A1A',
        'on-accent': '#FFFFFF',
        'horizon-short': '#1A1A1A',
      },
      dark: {
        bg: '#0B0B0B',
        surface: '#171717',
        'surface-muted': '#111111',
        'surface-strong': '#222222',
        'on-strong': '#F2F2F2',
        text: '#F2F2F2',
        'text-muted': '#9A9A9A',
        border: '#2A2A2A',
        accent: '#F2F2F2',
        'on-accent': '#111111',
        'horizon-short': '#F2F2F2',
      },
    },
  },
  {
    id: 'salvia',
    name: 'Salvia',
    builtIn: true,
    palettes: {
      light: {
        bg: '#ECEEE6',
        surface: '#FDFDF9',
        'surface-muted': '#E0E4D8',
        'surface-strong': '#2F3A2E',
        'on-strong': '#F3F5EE',
        text: '#1B2219',
        'text-muted': '#5F6B5B',
        border: '#D3D9CA',
        accent: '#557F58',
        'on-accent': '#FFFFFF',
        'horizon-short': '#557F58',
      },
      dark: {
        bg: '#0E120D',
        surface: '#181E17',
        'surface-muted': '#121711',
        'surface-strong': '#222B21',
        'on-strong': '#EEF2EA',
        text: '#EEF2EA',
        'text-muted': '#95A190',
        border: '#2A3428',
        accent: '#8DBB8F',
        'on-accent': '#102012',
        'horizon-short': '#8DBB8F',
      },
    },
  },
]

export const allThemes = (s: ThemeSettings): ThemeDef[] => [
  ...PRESET_THEMES,
  ...s.customThemes.map((t) => ({ ...t, builtIn: false })),
]

export const findTheme = (s: ThemeSettings, id: string): ThemeDef | undefined =>
  allThemes(s).find((t) => t.id === id)

export const themePalette = (t: Pick<ThemeDef, 'palettes'>, mode: ColorMode): Palette =>
  resolvePalette(t, mode)

/** Tiene solo i colori validi e diversi dal default di quella modalità. */
export function compactPalette(
  p: Partial<Record<string, unknown>>,
  mode: ColorMode,
): Partial<Palette> {
  const out: Partial<Palette> = {}
  for (const token of ALL_TOKENS) {
    const raw = p[token]
    if (typeof raw !== 'string') continue
    const hex = normalizeHex(raw)
    if (hex && hex !== DEFAULT_PALETTES[mode][token]) out[token] = hex
  }
  return out
}

const compactAll = (
  p: Partial<Record<ColorMode, Partial<Record<string, unknown>>>>,
): ThemePalettes => ({
  light: compactPalette(p.light ?? {}, 'light'),
  dark: compactPalette(p.dark ?? {}, 'dark'),
})

const samePalettes = (a: Pick<ThemeDef, 'palettes'>, b: Pick<ThemeDef, 'palettes'>) =>
  MODES.every((m) => {
    const pa = resolvePalette(a, m)
    const pb = resolvePalette(b, m)
    return ALL_TOKENS.every((t) => pa[t] === pb[t])
  })

/** Il tema attivo esiste ancora? (un tema personalizzato eliminato → null). */
export const activeTheme = (s: ThemeSettings) => findTheme(s, s.themeId) ?? null

/** I colori in uso sono stati cambiati rispetto al tema da cui partono? */
export function isModified(s: ThemeSettings): boolean {
  const t = activeTheme(s)
  return !t || !samePalettes(s, t)
}

/** I token diversi dal tema attivo, per modalità (per il pallino "modificato"). */
export function modifiedTokens(s: ThemeSettings, mode: ColorMode): Set<Token> {
  const t = activeTheme(s)
  const base = t ? resolvePalette(t, mode) : DEFAULT_PALETTES[mode]
  const cur = resolvePalette(s, mode)
  return new Set(ALL_TOKENS.filter((k) => cur[k] !== base[k]))
}

export function applyThemeDef(s: ThemeSettings, t: ThemeDef): ThemeSettings {
  return { ...s, themeId: t.id, palettes: compactAll(t.palettes) }
}

export function setToken(
  s: ThemeSettings,
  mode: ColorMode,
  token: Token,
  value: string,
): ThemeSettings {
  const hex = normalizeHex(value)
  if (!hex) return s
  const next = { ...s.palettes[mode], [token]: hex }
  return { ...s, palettes: { ...s.palettes, [mode]: compactPalette(next, mode) } }
}

/** Rimette il colore del tema attivo (o del default, se il tema non c'è più). */
export function resetToken(s: ThemeSettings, mode: ColorMode, token: Token): ThemeSettings {
  const t = activeTheme(s)
  const value = t ? resolvePalette(t, mode)[token] : DEFAULT_PALETTES[mode][token]
  return setToken(s, mode, token, value)
}

/** Ripristina i colori di default (tema UrLife); modalità e temi salvati restano. */
export const resetColors = (s: ThemeSettings): ThemeSettings => ({
  ...s,
  themeId: DEFAULT_THEME_ID,
  palettes: { light: {}, dark: {} },
})

const nameKey = (n: string) => n.trim().toLowerCase()

/** Nome libero: se esiste già aggiunge " (2)", " (3)"… */
export function uniqueThemeName(s: ThemeSettings, name: string, exceptId?: string): string {
  const base = name.trim() || 'Il mio tema'
  const taken = new Set(
    allThemes(s)
      .filter((t) => t.id !== exceptId)
      .map((t) => nameKey(t.name)),
  )
  if (!taken.has(nameKey(base))) return base
  let i = 2
  while (taken.has(nameKey(`${base} (${i})`))) i++
  return `${base} (${i})`
}

/** Salva i colori in uso come nuovo tema personalizzato e lo rende attivo. */
export function saveAsTheme(
  s: ThemeSettings,
  name: string,
): { settings: ThemeSettings; theme: CustomTheme } {
  const theme: CustomTheme = {
    id: newId(),
    name: uniqueThemeName(s, name),
    palettes: compactAll(s.palettes),
  }
  return { settings: { ...s, themeId: theme.id, customThemes: [...s.customThemes, theme] }, theme }
}

/** Sovrascrive un tema personalizzato con i colori in uso. */
export function updateCustomTheme(s: ThemeSettings, id: string): ThemeSettings {
  return {
    ...s,
    themeId: id,
    customThemes: s.customThemes.map((t) =>
      t.id === id ? { ...t, palettes: compactAll(s.palettes) } : t,
    ),
  }
}

export function renameCustomTheme(s: ThemeSettings, id: string, name: string): ThemeSettings {
  return {
    ...s,
    customThemes: s.customThemes.map((t) =>
      t.id === id ? { ...t, name: uniqueThemeName(s, name, id) } : t,
    ),
  }
}

/** Elimina un tema personalizzato; se era attivo, i colori in uso restano (diventano "modificati"). */
export function deleteCustomTheme(s: ThemeSettings, id: string): ThemeSettings {
  return { ...s, customThemes: s.customThemes.filter((t) => t.id !== id) }
}

/* ---------- Esporta / importa ---------- */

export const THEME_FILE_KIND = 'urlife-theme'

export interface ThemeFile {
  kind: typeof THEME_FILE_KIND
  version: 1
  name: string
  /** Palette complete (anche i colori uguali al default), così il file è leggibile da solo. */
  palettes: Record<ColorMode, Palette>
}

export function exportThemeFile(t: Pick<ThemeDef, 'name' | 'palettes'>): ThemeFile {
  return {
    kind: THEME_FILE_KIND,
    version: 1,
    name: t.name,
    palettes: { light: resolvePalette(t, 'light'), dark: resolvePalette(t, 'dark') },
  }
}

export const themeFileName = (name: string) =>
  `urlife-tema-${
    name
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'tema'
  }.json`

/**
 * Legge un file tema. Accetta anche un file con una sola modalità o con colori
 * mancanti (ricadono sul default); i token sconosciuti vengono ignorati.
 */
export function parseThemeFile(text: string): { name: string; palettes: ThemePalettes } {
  let data: unknown
  try {
    data = JSON.parse(text)
  } catch {
    throw new Error('Il file non è un JSON valido.')
  }
  if (!data || typeof data !== 'object') throw new Error('Il file non contiene un tema.')
  const d = data as Record<string, unknown>
  if (d.kind !== THEME_FILE_KIND) throw new Error('Questo file non è un tema di UrLife.')
  const pal = d.palettes as Partial<Record<ColorMode, Record<string, unknown>>> | undefined
  if (
    !pal ||
    typeof pal !== 'object' ||
    (typeof pal.light !== 'object' && typeof pal.dark !== 'object')
  )
    throw new Error('Il tema non contiene colori.')
  const name =
    typeof d.name === 'string' && d.name.trim() ? d.name.trim().slice(0, 40) : 'Tema importato'
  const valid = MODES.some((m) =>
    ALL_TOKENS.some((t) => typeof pal[m]?.[t] === 'string' && normalizeHex(pal[m]![t] as string)),
  )
  if (!valid) throw new Error('Il tema non contiene colori validi.')
  return { name, palettes: compactAll(pal) }
}

/** Aggiunge un tema importato ai temi personalizzati e lo applica. */
export function importTheme(
  s: ThemeSettings,
  imported: { name: string; palettes: ThemePalettes },
): { settings: ThemeSettings; theme: CustomTheme } {
  const theme: CustomTheme = {
    id: newId(),
    name: uniqueThemeName(s, imported.name),
    palettes: imported.palettes,
  }
  return {
    settings: {
      ...s,
      themeId: theme.id,
      palettes: imported.palettes,
      customThemes: [...s.customThemes, theme],
    },
    theme,
  }
}
