import { useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import { Clock, X } from 'lucide-react'
import { Button, IconButton, Sheet, TimeInput } from '@/components/ui'
import type { CalendarCategory } from '@/db/types'
import { minutesToTime, timeToMinutes } from '@/lib/time'
import { CategoryChips } from './EventSheets'
import { type EventDraft, longDate } from './events'
import type { Anchor } from './layout'

const WIDTH = 360

/**
 * Popover rapido dopo un clic o un trascinamento sulla griglia (titolo, orario, categoria),
 * come in Google Calendar. Su telefono è un foglio dal basso.
 */
export function QuickEvent({
  draft,
  anchor,
  desktop,
  categories,
  onChange,
  onClose,
  onSave,
  onMore,
}: {
  draft: EventDraft | null
  anchor: Anchor | null
  desktop: boolean
  categories: CalendarCategory[]
  onChange: (d: EventDraft) => void
  onClose: () => void
  onSave: () => void
  onMore: () => void
}) {
  if (!draft) return null
  const set = (patch: Partial<EventDraft>) => onChange({ ...draft, ...patch })
  const body = (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        onSave()
      }}
      className="flex flex-col gap-4"
    >
      <input
        autoFocus
        aria-label="Titolo"
        placeholder="Aggiungi titolo"
        maxLength={120}
        value={draft.title}
        onChange={(e) => set({ title: e.target.value })}
        className="border-b-2 border-border bg-transparent pb-1.5 text-xl font-medium outline-none placeholder:text-muted focus:border-calendario"
      />
      <div className="flex gap-3">
        <Clock className="mt-2.5 size-5 shrink-0 text-muted" />
        <div className="flex min-w-0 flex-1 flex-col gap-2">
          <p className="text-sm font-medium first-letter:uppercase">{longDate(draft.day)}</p>
          <div className="flex items-center gap-2">
            <TimeInput
              ariaLabel="Inizio"
              className="flex-1"
              value={draft.startTime}
              allowEmpty={false}
              onChange={(t) => {
                const dur = timeToMinutes(draft.endTime) - timeToMinutes(draft.startTime)
                set({
                  startTime: t,
                  endTime: minutesToTime(timeToMinutes(t) + (dur > 0 ? dur : 60)),
                })
              }}
            />
            <span className="text-muted">–</span>
            <TimeInput
              ariaLabel="Fine"
              className="flex-1"
              value={draft.endTime}
              allowEmpty={false}
              onChange={(t) => set({ endTime: t })}
            />
          </div>
        </div>
      </div>
      <CategoryChips
        categories={categories}
        value={draft.categoryId}
        onChange={(categoryId) => set({ categoryId })}
        small
      />
      <div className="flex items-center justify-end gap-2">
        <Button type="button" variant="ghost" size="sm" onClick={onMore}>
          Altre opzioni
        </Button>
        <Button type="submit" size="sm">
          Salva
        </Button>
      </div>
    </form>
  )

  if (!desktop || !anchor)
    return (
      <Sheet open onClose={onClose} size="sm">
        {body}
      </Sheet>
    )
  return (
    <Popover anchor={anchor} onClose={onClose}>
      {body}
    </Popover>
  )
}

/** Pannello flottante accanto al punto cliccato, che resta dentro lo schermo. */
function Popover({
  anchor,
  onClose,
  children,
}: {
  anchor: Anchor
  onClose: () => void
  children: React.ReactNode
}) {
  const ref = useRef<HTMLDivElement>(null)
  const onCloseRef = useRef(onClose)
  useEffect(() => {
    onCloseRef.current = onClose
  })
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onCloseRef.current()
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [])

  const vw = window.innerWidth
  const vh = window.innerHeight
  // a destra del punto se c'è spazio, altrimenti a sinistra
  // accanto alla colonna del giorno: a destra se c'è spazio, altrimenti a sinistra
  const left =
    anchor.right + 12 + WIDTH < vw - 8 ? anchor.right + 12 : Math.max(8, anchor.left - 12 - WIDTH)
  const top = Math.max(8, Math.min(anchor.y - 60, vh - 340))

  return createPortal(
    <div
      className="fixed inset-0 z-50"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div
        ref={ref}
        role="dialog"
        aria-label="Nuovo evento"
        className="absolute animate-pop-in rounded-card bg-bg p-5 pt-3 shadow-2xl ring-1 ring-border"
        style={{ left, top, width: WIDTH }}
      >
        <div className="-mr-2 mb-1 flex justify-end">
          <IconButton label="Chiudi" size="sm" variant="ghost" onClick={onClose}>
            <X className="size-5" />
          </IconButton>
        </div>
        {children}
      </div>
    </div>,
    document.body,
  )
}
