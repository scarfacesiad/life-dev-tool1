import { Minus, Plus } from 'lucide-react'
import { cn } from '@/lib/cn'
import { IconButton } from './Button'

/** Contatore con pulsanti – / + (dipendenze, serie, porzioni). */
export function NumberStepper({
  value,
  onChange,
  min = 0,
  max,
  step = 1,
  label,
  className,
  format = (n) => String(n),
}: {
  value: number
  onChange: (value: number) => void
  min?: number
  max?: number
  step?: number
  label: string
  className?: string
  format?: (n: number) => string
}) {
  return (
    <div className={cn('inline-flex items-center gap-2', className)} role="group" aria-label={label}>
      <IconButton
        label={`${label}: diminuisci`}
        size="md"
        onClick={() => onChange(Math.max(min, value - step))}
        disabled={value <= min}
      >
        <Minus className="size-5" />
      </IconButton>
      <span className="min-w-10 text-center text-xl font-bold tabular-nums" aria-live="polite">
        {format(value)}
      </span>
      <IconButton
        label={`${label}: aumenta`}
        size="md"
        variant="primary"
        onClick={() => onChange(max === undefined ? value + step : Math.min(max, value + step))}
        disabled={max !== undefined && value >= max}
      >
        <Plus className="size-5" />
      </IconButton>
    </div>
  )
}
