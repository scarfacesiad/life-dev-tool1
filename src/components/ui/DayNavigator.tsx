import { CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react'
import { addDaysKey, formatDate, relativeDayLabel } from '@/lib/dates'
import { cn } from '@/lib/cn'
import { IconButton } from './Button'

/** Selettore giorno: ‹ Oggi / Domani / data › con calendario nativo. */
export function DayNavigator({
  day,
  today,
  onChange,
  className,
  maxDay,
}: {
  day: string
  today: string
  onChange: (day: string) => void
  className?: string
  maxDay?: string
}) {
  const tomorrow = addDaysKey(today, 1)
  const chip = (target: string, label: string) => (
    <button
      type="button"
      aria-pressed={day === target}
      onClick={() => onChange(target)}
      className="touch-target min-h-10 rounded-full px-4 text-sm font-medium text-muted transition aria-pressed:bg-surface aria-pressed:text-text aria-pressed:shadow-soft"
    >
      {label}
    </button>
  )
  const isOther = day !== today && day !== tomorrow
  return (
    <div className={cn('flex flex-wrap items-center gap-2', className)}>
      <div className="flex items-center rounded-full bg-surface-muted p-1">
        <IconButton label="Giorno precedente" size="sm" variant="ghost" onClick={() => onChange(addDaysKey(day, -1))}>
          <ChevronLeft className="size-5" />
        </IconButton>
        {chip(today, 'Oggi')}
        {chip(tomorrow, 'Domani')}
        <label
          className={cn(
            'relative flex min-h-10 cursor-pointer items-center gap-1.5 rounded-full px-3 text-sm font-medium text-muted',
            isOther && 'bg-surface text-text shadow-soft',
          )}
        >
          <CalendarDays className="size-4" aria-hidden />
          {isOther ? formatDate(day) : 'Data'}
          <input
            type="date"
            aria-label="Scegli una data"
            value={day}
            max={maxDay}
            onChange={(e) => e.target.value && onChange(e.target.value)}
            className="absolute inset-0 cursor-pointer opacity-0"
          />
        </label>
        <IconButton
          label="Giorno successivo"
          size="sm"
          variant="ghost"
          disabled={!!maxDay && day >= maxDay}
          onClick={() => onChange(addDaysKey(day, 1))}
        >
          <ChevronRight className="size-5" />
        </IconButton>
      </div>
      {isOther && <span className="text-sm text-muted first-letter:uppercase">{relativeDayLabel(day, today)}</span>}
    </div>
  )
}
