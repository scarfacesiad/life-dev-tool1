import { useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import { X } from 'lucide-react'
import { cn } from '@/lib/cn'
import { IconButton } from './Button'

function useOverlayBehaviour(open: boolean, onClose: () => void) {
  const panelRef = useRef<HTMLDivElement>(null)
  const onCloseRef = useRef(onClose)
  useEffect(() => {
    onCloseRef.current = onClose
  })

  useEffect(() => {
    if (!open) return
    const previous = document.activeElement as HTMLElement | null
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCloseRef.current()
    }
    document.addEventListener('keydown', onKey)
    const overflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    // focus sul primo campo, altrimenti sul pannello
    requestAnimationFrame(() => {
      const panel = panelRef.current
      const first = panel?.querySelector<HTMLElement>('[autofocus], input, textarea, select')
      ;(first ?? panel)?.focus()
    })
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = overflow
      previous?.focus?.()
    }
  }, [open])

  return panelRef
}

export interface SheetProps {
  open: boolean
  onClose: () => void
  title?: React.ReactNode
  children: React.ReactNode
  footer?: React.ReactNode
  className?: string
  /** "auto": bottom sheet su telefono, finestra centrata su PC. */
  placement?: 'auto' | 'center' | 'bottom'
  size?: 'sm' | 'md' | 'lg'
}

/** Finestra modale: bottom sheet su telefono, dialog centrato su PC. */
export function Sheet({
  open,
  onClose,
  title,
  children,
  footer,
  className,
  placement = 'auto',
  size = 'md',
}: SheetProps) {
  const panelRef = useOverlayBehaviour(open, onClose)
  if (!open) return null

  const maxW = { sm: 'md:max-w-sm', md: 'md:max-w-lg', lg: 'md:max-w-3xl' }[size]
  const isBottom = placement === 'bottom'
  const isCenter = placement === 'center'

  return createPortal(
    <div
      className={cn(
        'fixed inset-0 z-50 flex animate-fade-in bg-black/40 backdrop-blur-[2px]',
        isCenter ? 'items-center justify-center p-4' : 'items-end justify-center',
        placement === 'auto' && 'md:items-center md:p-4',
      )}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label={typeof title === 'string' ? title : undefined}
        tabIndex={-1}
        className={cn(
          'flex max-h-[92dvh] w-full flex-col bg-bg text-text shadow-2xl outline-none',
          isCenter
            ? 'max-w-md animate-pop-in rounded-card'
            : 'animate-sheet-in rounded-t-card pb-[env(safe-area-inset-bottom)]',
          placement === 'auto' && 'md:animate-pop-in md:rounded-card md:pb-0',
          !isBottom && maxW,
          className,
        )}
      >
        {!isCenter && (
          <div
            className={cn('mx-auto mt-2.5 h-1.5 w-10 rounded-full bg-border', placement === 'auto' && 'md:hidden')}
          />
        )}
        {title !== undefined && (
          <div className="flex items-center gap-3 px-5 pt-4 pb-2">
            <h2 className="flex-1 text-lg font-semibold">{title}</h2>
            <IconButton label="Chiudi" size="sm" variant="ghost" onClick={onClose}>
              <X className="size-5" />
            </IconButton>
          </div>
        )}
        <div className="flex-1 overflow-y-auto px-5 pt-2 pb-5">{children}</div>
        {footer && <div className="flex gap-3 border-t border-border px-5 py-4">{footer}</div>}
      </div>
    </div>,
    document.body,
  )
}

/** Dialog di conferma (es. eliminazioni). */
export function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel = 'Conferma',
  cancelLabel = 'Annulla',
  danger,
  onConfirm,
  onCancel,
}: {
  open: boolean
  title: string
  message?: React.ReactNode
  confirmLabel?: string
  cancelLabel?: string
  danger?: boolean
  onConfirm: () => void
  onCancel: () => void
}) {
  return (
    <Sheet open={open} onClose={onCancel} title={title} placement="center" size="sm">
      {message && <div className="text-sm text-muted">{message}</div>}
      <div className="mt-6 flex gap-3">
        <button
          type="button"
          className="min-h-11 flex-1 rounded-full bg-surface-muted font-semibold"
          onClick={onCancel}
        >
          {cancelLabel}
        </button>
        <button
          type="button"
          className={cn(
            'min-h-11 flex-1 rounded-full font-semibold',
            danger ? 'bg-danger text-white' : 'bg-accent text-on-accent',
          )}
          onClick={onConfirm}
        >
          {confirmLabel}
        </button>
      </div>
    </Sheet>
  )
}
