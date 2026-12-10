import { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { AlertTriangle, CheckCircle2, Info, XCircle } from 'lucide-react'
import { cn } from '@/lib/cn'

export type ToastKind = 'info' | 'success' | 'warning' | 'error'

interface ToastItem {
  id: number
  kind: ToastKind
  message: React.ReactNode
  action?: { label: string; onClick: () => void }
}

interface ToastApi {
  show: (
    message: React.ReactNode,
    opts?: { kind?: ToastKind; action?: ToastItem['action']; duration?: number },
  ) => void
}

const ToastContext = createContext<ToastApi | null>(null)

const icons: Record<ToastKind, React.ReactNode> = {
  info: <Info className="size-5 text-accent" />,
  success: <CheckCircle2 className="size-5 text-success" />,
  warning: <AlertTriangle className="size-5 text-warning" />,
  error: <XCircle className="size-5 text-danger" />,
}

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([])
  const nextId = useRef(1)

  const dismiss = useCallback((id: number) => setItems((all) => all.filter((t) => t.id !== id)), [])

  const show = useCallback<ToastApi['show']>(
    (message, opts = {}) => {
      const id = nextId.current++
      setItems((all) => [...all.slice(-2), { id, kind: opts.kind ?? 'info', message, action: opts.action }])
      window.setTimeout(() => dismiss(id), opts.duration ?? 4000)
    },
    [dismiss],
  )

  const api = useMemo(() => ({ show }), [show])

  return (
    <ToastContext.Provider value={api}>
      {children}
      {createPortal(
        <div
          aria-live="polite"
          className="pointer-events-none fixed inset-x-0 bottom-24 z-[60] flex flex-col items-center gap-2 px-4 md:top-5 md:right-5 md:bottom-auto md:left-auto md:items-end"
        >
          {items.map((t) => (
            <div
              key={t.id}
              role="status"
              className={cn(
                'pointer-events-auto flex w-full max-w-sm animate-pop-in items-center gap-3 rounded-2xl bg-surface-strong px-4 py-3 text-sm text-on-strong shadow-soft',
              )}
            >
              {icons[t.kind]}
              <div className="flex-1">{t.message}</div>
              {t.action && (
                <button
                  type="button"
                  className="min-h-9 rounded-full px-3 font-semibold text-accent"
                  onClick={() => {
                    t.action!.onClick()
                    dismiss(t.id)
                  }}
                >
                  {t.action.label}
                </button>
              )}
            </div>
          ))}
        </div>,
        document.body,
      )}
    </ToastContext.Provider>
  )
}

// eslint-disable-next-line react-refresh/only-export-components
export function useToast() {
  const ctx = useContext(ToastContext)
  if (!ctx) throw new Error('useToast deve stare dentro ToastProvider')
  return ctx
}
