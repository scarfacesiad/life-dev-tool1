import { lazy, Suspense } from 'react'
import { BrowserRouter, Route, Routes } from 'react-router-dom'
import { ToastProvider } from '@/components/ui'
import { ThemeProvider } from '@/theme/ThemeProvider'
import { AppShell } from '@/app/AppShell'
import { QuickAddProvider } from '@/app/QuickAdd'
import { SectionPlaceholder } from '@/app/SectionPlaceholder'
import { SECTIONS } from '@/app/sections'
import { SettingsSync } from '@/app/SettingsSync'
import { PwaUpdater } from '@/app/pwa/PwaUpdater'
import { GoalsSync } from '@/features/obiettivi/GoalsSync'
import { CheckinReminder } from '@/features/checkin/CheckinReminder'
import { CheckinNotifier } from '@/features/checkin/CheckinNotifier'
import { PushNotifier } from '@/features/checkin/PushNotifier'
import type { SectionId } from '@/app/sections'

// Una pagina per file: si scarica quando serve (il service worker le mette comunque tutte in cache).
const HomePage = lazy(() => import('@/features/home/HomePage'))
const PersonalePage = lazy(() => import('@/features/personale/PersonalePage'))
const MoneyPage = lazy(() => import('@/features/money/MoneyPage'))
const SonnoPage = lazy(() => import('@/features/sonno/SonnoPage'))
const ObiettiviPage = lazy(() => import('@/features/obiettivi/ObiettiviPage'))
const CheckinPage = lazy(() => import('@/features/checkin/CheckinPage'))
const CalendarioPage = lazy(() => import('@/features/calendario/CalendarioPage'))
const FitnessPage = lazy(() => import('@/features/fitness/FitnessPage'))
const ImpostazioniPage = lazy(() => import('@/features/impostazioni/ImpostazioniPage'))
const UiShowcase = lazy(() => import('@/dev/UiShowcase'))

/** Mentre si carica la pagina: spazio vuoto (di solito dura pochi millisecondi). */
function PageFallback() {
  return <div aria-busy="true" aria-label="Caricamento" className="min-h-[60vh]" />
}

const page = (node: React.ReactNode) => <Suspense fallback={<PageFallback />}>{node}</Suspense>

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
            <CheckinNotifier />
            <PushNotifier />
            <PwaUpdater />
            <Routes>
              <Route path="/dev/ui" element={page(<UiShowcase />)} />
              <Route element={<AppShell />}>
                {SECTIONS.map((s) => (
                  <Route
                    key={s.id}
                    path={s.path}
                    element={page(PAGES[s.id] ?? <SectionPlaceholder title={s.label} />)}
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
