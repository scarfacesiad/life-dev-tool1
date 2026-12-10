import { createContext, lazy, Suspense, useCallback, useContext, useMemo, useState } from 'react'
import { Sheet } from '@/components/ui'
import type { QuickAddKind } from '@/features/home/QuickForms'
import { QUICK_ITEMS } from './quickItems'

export type { QuickAddKind }

interface QuickAddApi {
  /** Senza argomento apre il foglio "+"; con una voce apre direttamente il suo form. */
  open: (kind?: QuickAddKind) => void
}

// i form (spesa, sonno, pasto…) si scaricano al primo uso: tengono leggero l'avvio dell'app
const QuickForm = lazy(() =>
  import('@/features/home/QuickForms').then((m) => ({ default: m.QuickForm })),
)

const QuickAddContext = createContext<QuickAddApi | null>(null)

/** Foglio "+" per l'inserimento rapido: un tap sulla voce apre il form (max 2 tap). */
export function QuickAddProvider({ children }: { children: React.ReactNode }) {
  const [menuOpen, setMenuOpen] = useState(false)
  const [kind, setKind] = useState<QuickAddKind | null>(null)
  const open = useCallback((k?: QuickAddKind) => {
    if (k) setKind(k)
    else setMenuOpen(true)
  }, [])
  const api = useMemo(() => ({ open }), [open])

  return (
    <QuickAddContext.Provider value={api}>
      {children}
      <Sheet open={menuOpen} onClose={() => setMenuOpen(false)} title="Aggiungi" size="sm">
        <div className="grid grid-cols-3 gap-3 sm:grid-cols-4">
          {QUICK_ITEMS.map((it) => (
            <button
              key={it.kind}
              type="button"
              className="flex min-h-24 flex-col items-center justify-center gap-2 rounded-3xl bg-surface p-3 text-sm font-medium shadow-soft transition active:scale-95"
              onClick={() => {
                setMenuOpen(false)
                setKind(it.kind)
              }}
            >
              <it.icon className="size-6 text-accent" aria-hidden />
              {it.label}
            </button>
          ))}
        </div>
      </Sheet>
      {kind && (
        <Suspense fallback={null}>
          <QuickForm kind={kind} onClose={() => setKind(null)} />
        </Suspense>
      )}
    </QuickAddContext.Provider>
  )
}

// eslint-disable-next-line react-refresh/only-export-components
export function useQuickAdd() {
  const ctx = useContext(QuickAddContext)
  if (!ctx) throw new Error('useQuickAdd deve stare dentro QuickAddProvider')
  return ctx
}
