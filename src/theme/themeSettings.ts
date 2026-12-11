import { applyPalette, DEFAULT_PALETTES, type ColorMode, type Palette } from './tokens'

export type ModePreference = ColorMode | 'auto'

/** Palette chiara e scura di un tema: solo i colori diversi dal tema UrLife di default. */
export type ThemePalettes = Record<ColorMode, Partial<Palette>>

export interface CustomTheme {
  id: string
  name: string
  palettes: ThemePalettes
}

export interface ThemeSettings {
  mode: ModePreference
  /** Palette in uso per modalità; i valori mancanti ricadono sul default. */
  palettes: ThemePalettes
  /** Tema da cui partono i colori in uso (predefinito o personalizzato). */
  themeId: string
  /** Temi salvati dall'utente. */
  customThemes: CustomTheme[]
}

const STORAGE_KEY = 'urlife.theme'

export const DEFAULT_THEME_ID = 'urlife'

export const DEFAULT_THEME_SETTINGS: ThemeSettings = {
  mode: 'light',
  palettes: { light: {}, dark: {} },
  themeId: DEFAULT_THEME_ID,
  customThemes: [],
}

/** Rende valido un oggetto letto da localStorage o da un backup. */
export function sanitizeThemeSettings(
  parsed: Partial<ThemeSettings> | null | undefined,
): ThemeSettings {
  const p = parsed ?? {}
  const mode: ModePreference = p.mode === 'dark' || p.mode === 'auto' ? p.mode : 'light'
  const pal = (x: Partial<ThemePalettes> | undefined): ThemePalettes => ({
    light: { ...(x?.light ?? {}) },
    dark: { ...(x?.dark ?? {}) },
  })
  return {
    mode,
    palettes: pal(p.palettes),
    themeId: typeof p.themeId === 'string' ? p.themeId : DEFAULT_THEME_ID,
    customThemes: Array.isArray(p.customThemes)
      ? p.customThemes
          .filter((t) => t && typeof t.id === 'string' && typeof t.name === 'string')
          .map((t) => ({ id: t.id, name: t.name, palettes: pal(t.palettes) }))
      : [],
  }
}

export function loadThemeSettings(): ThemeSettings {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return DEFAULT_THEME_SETTINGS
    return sanitizeThemeSettings(JSON.parse(raw) as Partial<ThemeSettings>)
  } catch {
    return DEFAULT_THEME_SETTINGS
  }
}

export function systemMode(): ColorMode {
  return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
}

export function resolvePalette(
  settings: Pick<ThemeSettings, 'palettes'>,
  mode: ColorMode,
): Palette {
  return { ...DEFAULT_PALETTES[mode], ...settings.palettes[mode] }
}

/** Applica tema a <html>: classe `dark` + variabili CSS. Usata anche prima del primo render. */
export function applyTheme(settings: ThemeSettings, mode: ColorMode) {
  const root = document.documentElement
  root.classList.toggle('dark', mode === 'dark')
  root.style.colorScheme = mode
  const palette = resolvePalette(settings, mode)
  applyPalette(palette)
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', palette.bg)
}

const UPDATED_KEY = 'urlife.theme.updatedAt'
/** Il tema "di fabbrica" non è mai una scelta: perde sempre contro quello di un altro dispositivo. */
const NEVER = '2000-01-01T00:00:00.000Z'

/** Evento della finestra: il tema è cambiato su questo dispositivo (la sync lo invia). */
export const THEME_CHANGED_EVENT = 'urlife:theme-changed'
/** Evento della finestra: è arrivato un tema da un altro dispositivo (ThemeProvider lo ricarica). */
export const THEME_REMOTE_EVENT = 'urlife:theme-remote'

/**
 * Salva il tema. La data di modifica cambia solo se il tema è davvero diverso (ThemeProvider
 * salva a ogni render del tema, anche al primo avvio).
 */
export function saveThemeSettings(settings: ThemeSettings) {
  const json = JSON.stringify(settings)
  if (localStorage.getItem(STORAGE_KEY) === json) return
  const isDefault = json === JSON.stringify(DEFAULT_THEME_SETTINGS)
  const first = localStorage.getItem(STORAGE_KEY) == null
  localStorage.setItem(STORAGE_KEY, json)
  // primo salvataggio del tema predefinito: non è una scelta dell'utente
  localStorage.setItem(UPDATED_KEY, first && isDefault ? NEVER : new Date().toISOString())
  if (!(first && isDefault)) window.dispatchEvent(new Event(THEME_CHANGED_EVENT))
}

/** Tema salvato e data dell'ultima modifica (per la sync). */
export function getStoredTheme(): { value: ThemeSettings; updatedAt: string } {
  const value = loadThemeSettings()
  let updatedAt = localStorage.getItem(UPDATED_KEY)
  if (!updatedAt) {
    // tema salvato prima della sync (senza data): se è personalizzato vale come scelta di adesso
    const stored = localStorage.getItem(STORAGE_KEY)
    updatedAt =
      stored && JSON.stringify(value) !== JSON.stringify(DEFAULT_THEME_SETTINGS)
        ? new Date().toISOString()
        : NEVER
    localStorage.setItem(UPDATED_KEY, updatedAt)
  }
  return { value, updatedAt }
}

/** Applica un tema arrivato dalla sync, con la sua data (senza farlo ripartire verso il server). */
export function applyRemoteTheme(value: unknown, updatedAt: string) {
  const clean = sanitizeThemeSettings((value ?? {}) as Partial<ThemeSettings>)
  localStorage.setItem(STORAGE_KEY, JSON.stringify(clean))
  localStorage.setItem(UPDATED_KEY, updatedAt)
  window.dispatchEvent(new Event(THEME_REMOTE_EVENT))
}

/**
 * Torna al tema predefinito "mai scelto" (data 2000-01-01): al prossimo giro di sync vince quello
 * dell'account. Usato quando si cancellano da questo dispositivo i dati di un altro account.
 */
export function resetThemeToFactory() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(DEFAULT_THEME_SETTINGS))
  localStorage.setItem(UPDATED_KEY, NEVER)
  window.dispatchEvent(new Event(THEME_REMOTE_EVENT))
}
