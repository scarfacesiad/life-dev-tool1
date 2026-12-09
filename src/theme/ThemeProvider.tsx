import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import type { ColorMode, Palette } from './tokens'
import {
  applyTheme,
  systemMode,
  loadThemeSettings,
  resolvePalette,
  saveThemeSettings,
  type ModePreference,
  type ThemeSettings,
} from './themeSettings'

export type { ModePreference, ThemeSettings }

interface ThemeContextValue {
  settings: ThemeSettings
  /** Modalità effettiva (risolve "auto"). */
  mode: ColorMode
  palette: Palette
  setMode: (mode: ModePreference) => void
  setSettings: (settings: ThemeSettings) => void
}

const ThemeContext = createContext<ThemeContextValue | null>(null)

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [settings, setSettingsState] = useState<ThemeSettings>(loadThemeSettings)
  const [system, setSystem] = useState<ColorMode>(systemMode)

  useEffect(() => {
    const mq = window.matchMedia?.('(prefers-color-scheme: dark)')
    if (!mq) return
    const onChange = () => setSystem(mq.matches ? 'dark' : 'light')
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [])

  const mode: ColorMode = settings.mode === 'auto' ? system : settings.mode
  const palette = useMemo(() => resolvePalette(settings, mode), [settings, mode])

  useEffect(() => {
    applyTheme(settings, mode)
  }, [settings, mode])

  const setSettings = useCallback((next: ThemeSettings) => {
    setSettingsState(next)
    saveThemeSettings(next)
  }, [])

  const setMode = useCallback(
    (m: ModePreference) => setSettings({ ...settings, mode: m }),
    [settings, setSettings],
  )

  const value = useMemo(
    () => ({ settings, mode, palette, setMode, setSettings }),
    [settings, mode, palette, setMode, setSettings],
  )
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export function useTheme() {
  const ctx = useContext(ThemeContext)
  if (!ctx) throw new Error('useTheme deve stare dentro ThemeProvider')
  return ctx
}
