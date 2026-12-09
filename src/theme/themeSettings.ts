import { applyPalette, DEFAULT_PALETTES, type ColorMode, type Palette } from './tokens'

export type ModePreference = ColorMode | 'auto'

export interface ThemeSettings {
  mode: ModePreference
  /** Palette per modalità; i valori mancanti ricadono sul default. */
  palettes: Record<ColorMode, Partial<Palette>>
}

const STORAGE_KEY = 'urlife.theme'

export const DEFAULT_THEME_SETTINGS: ThemeSettings = {
  mode: 'light',
  palettes: { light: {}, dark: {} },
}

export function loadThemeSettings(): ThemeSettings {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return DEFAULT_THEME_SETTINGS
    const parsed = JSON.parse(raw) as Partial<ThemeSettings>
    return {
      mode: parsed.mode ?? 'light',
      palettes: { light: parsed.palettes?.light ?? {}, dark: parsed.palettes?.dark ?? {} },
    }
  } catch {
    return DEFAULT_THEME_SETTINGS
  }
}

export function systemMode(): ColorMode {
  return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
}

export function resolvePalette(settings: ThemeSettings, mode: ColorMode): Palette {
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

export function saveThemeSettings(settings: ThemeSettings) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(settings))
}
