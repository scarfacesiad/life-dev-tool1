import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/manrope'
import './index.css'
import App from './App'
import { initInstallPrompt } from './app/pwa/install'
import { auth } from './sync/auth'
import { applyTheme, loadThemeSettings, systemMode } from './theme/themeSettings'

// Applica i colori prima del primo render per evitare il "lampo" bianco.
const initialTheme = loadThemeSettings()
applyTheme(initialTheme, initialTheme.mode === 'auto' ? systemMode() : initialTheme.mode)

initInstallPrompt()
// account (solo se il database online è configurato): legge la sessione salvata e i link delle email
void auth.start()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
