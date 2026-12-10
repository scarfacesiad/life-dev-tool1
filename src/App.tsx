import { BrowserRouter, Route, Routes } from 'react-router-dom'
import { ToastProvider } from '@/components/ui'
import { ThemeProvider } from '@/theme/ThemeProvider'
import UiShowcase from '@/dev/UiShowcase'
import { AppShell } from '@/app/AppShell'
import { QuickAddProvider } from '@/app/QuickAdd'
import { SectionPlaceholder } from '@/app/SectionPlaceholder'
import { SECTIONS } from '@/app/sections'
import { SettingsSync } from '@/app/SettingsSync'
import { GoalsSync } from '@/features/obiettivi/GoalsSync'
import PersonalePage from '@/features/personale/PersonalePage'
import MoneyPage from '@/features/money/MoneyPage'
import SonnoPage from '@/features/sonno/SonnoPage'
import ObiettiviPage from '@/features/obiettivi/ObiettiviPage'
import CheckinPage from '@/features/checkin/CheckinPage'
import { CheckinReminder } from '@/features/checkin/CheckinReminder'
import HomePage from '@/features/home/HomePage'
import CalendarioPage from '@/features/calendario/CalendarioPage'
import FitnessPage from '@/features/fitness/FitnessPage'
import ImpostazioniPage from '@/features/impostazioni/ImpostazioniPage'
import type { SectionId } from '@/app/sections'

const PAGES: Partial<Record<SectionId, React.ReactNode>> = {
  personale: <PersonalePage />,
  money: <MoneyPage />,
  sonno: <SonnoPage />,
  obiettivi: <ObiettiviPage />,
  checkin: <CheckinPage />,
  home: <HomePage />,
  calendario: <CalendarioPage />,
  fitness: <FitnessPage />,
  impostazioni: <ImpostazioniPage />,
}

export default function App() {
  return (
    <ThemeProvider>
      <ToastProvider>
        <BrowserRouter>
          <QuickAddProvider>
            <SettingsSync />
            <GoalsSync />
            <CheckinReminder />
            <Routes>
              <Route path="/dev/ui" element={<UiShowcase />} />
              <Route element={<AppShell />}>
                {SECTIONS.map((s) => (
                  <Route
                    key={s.id}
                    path={s.path}
                    element={PAGES[s.id] ?? <SectionPlaceholder title={s.label} />}
                  />
                ))}
                <Route path="*" element={<SectionPlaceholder title="Pagina non trovata" />} />
              </Route>
            </Routes>
          </QuickAddProvider>
        </BrowserRouter>
      </ToastProvider>
    </ThemeProvider>
  )
}
