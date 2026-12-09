import { createContext, useCallback, useContext, useMemo, useState } from 'react'
import { Cigarette, ListTodo, Moon, Scale, TrendingUp, Utensils, Wallet } from 'lucide-react'
import { Sheet, useToast } from '@/components/ui'

export type QuickAddKind = 'spesa' | 'entrata' | 'dipendenza' | 'todo' | 'sonno' | 'pasto' | 'peso'

const ITEMS: Array<{ kind: QuickAddKind; label: string; icon: React.ReactNode }> = [
  { kind: 'spesa', label: 'Spesa', icon: <Wallet className="size-6" /> },
  { kind: 'entrata', label: 'Entrata', icon: <TrendingUp className="size-6" /> },
  { kind: 'dipendenza', label: 'Dipendenza', icon: <Cigarette className="size-6" /> },
  { kind: 'todo', label: 'To-do', icon: <ListTodo className="size-6" /> },
  { kind: 'sonno', label: 'Sonno', icon: <Moon className="size-6" /> },
  { kind: 'pasto', label: 'Pasto', icon: <Utensils className="size-6" /> },
  { kind: 'peso', label: 'Peso', icon: <Scale className="size-6" /> },
]

interface QuickAddApi {
  open: () => void
}

const QuickAddContext = createContext<QuickAddApi | null>(null)

/** Foglio "+" per l'inserimento rapido. I form arrivano nelle sezioni (Blocco 20). */
export function QuickAddProvider({ children }: { children: React.ReactNode }) {
  const [isOpen, setOpen] = useState(false)
  const toast = useToast()
  const open = useCallback(() => setOpen(true), [])
  const api = useMemo(() => ({ open }), [open])

  return (
    <QuickAddContext.Provider value={api}>
      {children}
      <Sheet open={isOpen} onClose={() => setOpen(false)} title="Aggiungi" size="sm">
        <div className="grid grid-cols-3 gap-3 sm:grid-cols-4">
          {ITEMS.map((it) => (
            <button
              key={it.kind}
              type="button"
              className="flex min-h-24 flex-col items-center justify-center gap-2 rounded-3xl bg-surface p-3 text-sm font-medium shadow-soft transition active:scale-95"
              onClick={() => {
                setOpen(false)
                toast.show(`Inserimento rapido "${it.label}" in arrivo`, { kind: 'info' })
              }}
            >
              <span className="text-accent">{it.icon}</span>
              {it.label}
            </button>
          ))}
        </div>
      </Sheet>
    </QuickAddContext.Provider>
  )
}

// eslint-disable-next-line react-refresh/only-export-components
export function useQuickAdd() {
  const ctx = useContext(QuickAddContext)
  if (!ctx) throw new Error('useQuickAdd deve stare dentro QuickAddProvider')
  return ctx
}
