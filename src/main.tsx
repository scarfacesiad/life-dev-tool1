import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/manrope'
import './index.css'
import App from './App'
import { initInstallPrompt } from './app/pwa/install'
import { applyTheme, loadThemeSettings, systemMode } from './theme/themeSettings'

// Applica i colori prima del primo render per evitare il "lampo" bianco.
const initialTheme = loadThemeSettings()
applyTheme(initialTheme, initialTheme.mode === 'auto' ? systemMode() : initialTheme.mode)

initInstallPrompt()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
