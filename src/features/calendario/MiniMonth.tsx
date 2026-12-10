import { useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { IconButton } from '@/components/ui'
import type { DayKey } from '@/db/types'
import { cn } from '@/lib/cn'
import { addMonthsKey, monthOfDay } from '@/lib/dates'
import { monthGridDays, viewTitle } from './layout'

/** Mini calendario mensile (sidebar PC, menu del titolo su telefono). */
export function MiniMonth({
  selected,
  today,
  highlight,
  onSelect,
  className,
}: {
  selected: DayKey
  today: DayKey
  /** Giorni della vista corrente (sfondo leggero). */
  highlight?: DayKey[]
  onSelect: (d: DayKey) => void
  className?: string
}) {
  const [month, setMonth] = useState(monthOfDay(selected))
  const [prevSelected, setPrevSelected] = useState(selected)
  if (prevSelected !== selected) {
    setPrevSelected(selected)
    setMonth(monthOfDay(selected))
  }
  const days = monthGridDays(month)
  const hl = new Set(highlight)
  return (
    <div className={cn('select-none', className)}>
      <div className="mb-1 flex items-center">
        <span className="flex-1 pl-2 text-sm font-semibold">
          {viewTitle('month', `${month}-01`)}
        </span>
        <IconButton
          label="Mese precedente"
          size="sm"
          variant="ghost"
          onClick={() => setMonth(addMonthsKey(month, -1))}
        >
          <ChevronLeft className="size-4" />
        </IconButton>
        <IconButton
          label="Mese successivo"
          size="sm"
          variant="ghost"
          onClick={() => setMonth(addMonthsKey(month, 1))}
        >
          <ChevronRight className="size-4" />
        </IconButton>
      </div>
      <div className="grid grid-cols-7 text-center text-[11px] font-medium text-muted">
        {['L', 'M', 'M', 'G', 'V', 'S', 'D'].map((l, i) => (
          <span key={i} className="py-1">
            {l}
          </span>
        ))}
        {days.map((d) => {
          const out = monthOfDay(d) !== month
          const isToday = d === today
          const isSel = d === selected
          return (
            <span
              key={d}
              className={cn('flex justify-center py-0.5', hl.has(d) && 'bg-calendario/10')}
            >
              <button
                type="button"
                onClick={() => onSelect(d)}
                aria-label={d}
                aria-current={isToday ? 'date' : undefined}
                className={cn(
                  'flex size-7 items-center justify-center rounded-full text-xs tabular-nums transition',
                  isToday
                    ? 'bg-calendario font-semibold text-white'
                    : isSel
                      ? 'bg-calendario/20 font-semibold text-text'
                      : out
                        ? 'text-muted/70 hover:bg-surface-muted'
                        : 'text-text hover:bg-surface-muted',
                )}
              >
                {Number(d.slice(8))}
              </button>
            </span>
          )
        })}
      </div>
    </div>
  )
}
