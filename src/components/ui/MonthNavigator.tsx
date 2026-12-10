import { ChevronLeft, ChevronRight } from 'lucide-react'
import { addMonthsKey, formatMonth } from '@/lib/dates'
import { cn } from '@/lib/cn'
import { IconButton } from './Button'

/** Selettore mese: ‹ dicembre 2026 › (con "Questo mese" se si è altrove). */
export function MonthNavigator({
  month,
  current,
  onChange,
  className,
}: {
  month: string
  current: string
  onChange: (month: string) => void
  className?: string
}) {
  return (
    <div className={cn('flex flex-wrap items-center gap-2', className)}>
      <div className="flex items-center rounded-full bg-surface-muted p-1">
        <IconButton
          label="Mese precedente"
          size="sm"
          variant="ghost"
          onClick={() => onChange(addMonthsKey(month, -1))}
        >
          <ChevronLeft className="size-5" />
        </IconButton>
        <span className="min-w-36 px-2 text-center text-sm font-semibold first-letter:uppercase">
          {formatMonth(month)}
        </span>
        <IconButton
          label="Mese successivo"
          size="sm"
          variant="ghost"
          onClick={() => onChange(addMonthsKey(month, 1))}
        >
          <ChevronRight className="size-5" />
        </IconButton>
      </div>
      {month !== current && (
        <button
          type="button"
          onClick={() => onChange(current)}
          className="min-h-10 rounded-full px-3 text-sm font-medium text-accent"
        >
          Questo mese
        </button>
      )}
    </div>
  )
}
