import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/manrope'
import './index.css'
import App from './App'
import { applyTheme, loadThemeSettings, systemMode } from './theme/themeSettings'

// Applica i colori prima del primo render per evitare il "lampo" bianco.
const initialTheme = loadThemeSettings()
applyTheme(initialTheme, initialTheme.mode === 'auto' ? systemMode() : initialTheme.mode)

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
