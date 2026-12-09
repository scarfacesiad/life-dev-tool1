import { BrowserRouter, Route, Routes } from 'react-router-dom'
import { ToastProvider } from '@/components/ui'
import { ThemeProvider } from '@/theme/ThemeProvider'
import UiShowcase from '@/dev/UiShowcase'

function Placeholder() {
  return (
    <main className="flex min-h-dvh items-center justify-center">
      <h1 className="text-6xl font-semibold tracking-tight">UrLife</h1>
    </main>
  )
}

export default function App() {
  return (
    <ThemeProvider>
      <ToastProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/dev/ui" element={<UiShowcase />} />
            <Route path="*" element={<Placeholder />} />
          </Routes>
        </BrowserRouter>
      </ToastProvider>
    </ThemeProvider>
  )
}
