import { useEffect, useRef, useState } from 'react'
import { MoreVertical } from 'lucide-react'
import { cn } from '@/lib/cn'
import { IconButton } from './Button'

export interface MenuItem {
  label: string
  icon?: React.ReactNode
  onSelect: () => void
  danger?: boolean
}

/** Menu a tendina con i tre puntini. */
export function Menu({
  items,
  label = 'Altre azioni',
  className,
  triggerClassName,
}: {
  items: MenuItem[]
  label?: string
  className?: string
  triggerClassName?: string
}) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const onDown = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false)
    }
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    document.addEventListener('pointerdown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  return (
    <div ref={ref} className={cn('relative', className)}>
      <IconButton
        label={label}
        variant="ghost"
        size="sm"
        aria-haspopup="menu"
        aria-expanded={open}
        className={triggerClassName}
        onClick={() => setOpen((o) => !o)}
      >
        <MoreVertical className="size-5" />
      </IconButton>
      {open && (
        <div
          role="menu"
          className="absolute top-full right-0 z-40 mt-1 min-w-48 animate-pop-in overflow-hidden rounded-2xl bg-surface py-1.5 text-text shadow-soft ring-1 ring-border"
        >
          {items.map((it) => (
            <button
              key={it.label}
              type="button"
              role="menuitem"
              onClick={() => {
                setOpen(false)
                it.onSelect()
              }}
              className={cn(
                'flex min-h-11 w-full items-center gap-3 px-4 text-left text-sm hover:bg-surface-muted',
                it.danger && 'text-danger',
              )}
            >
              {it.icon}
              {it.label}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
