import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import type { ColorMode, Palette } from './tokens'
import {
  applyTheme,
  systemMode,
  loadThemeSettings,
  resolvePalette,
  saveThemeSettings,
  THEME_REMOTE_EVENT,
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
  /** Aggiornamento funzionale (sicuro anche con molti cambi di colore di fila). */
  update: (fn: (prev: ThemeSettings) => ThemeSettings) => void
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

  // tema arrivato da un altro dispositivo (sync)
  useEffect(() => {
    const onRemote = () => setSettingsState(loadThemeSettings())
    window.addEventListener(THEME_REMOTE_EVENT, onRemote)
    return () => window.removeEventListener(THEME_REMOTE_EVENT, onRemote)
  }, [])

  const mode: ColorMode = settings.mode === 'auto' ? system : settings.mode
  const palette = useMemo(() => resolvePalette(settings, mode), [settings, mode])

  useEffect(() => {
    applyTheme(settings, mode)
    saveThemeSettings(settings)
  }, [settings, mode])

  const setSettings = useCallback((next: ThemeSettings) => setSettingsState(next), [])
  const update = useCallback(
    (fn: (prev: ThemeSettings) => ThemeSettings) => setSettingsState(fn),
    [],
  )
  const setMode = useCallback((m: ModePreference) => update((s) => ({ ...s, mode: m })), [update])

  const value = useMemo(
    () => ({ settings, mode, palette, setMode, setSettings, update }),
    [settings, mode, palette, setMode, setSettings, update],
  )
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export function useTheme() {
  const ctx = useContext(ThemeContext)
  if (!ctx) throw new Error('useTheme deve stare dentro ThemeProvider')
  return ctx
}
