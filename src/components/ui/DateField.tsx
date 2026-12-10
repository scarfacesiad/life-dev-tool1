import { CalendarDays } from 'lucide-react'
import { addDaysKey, formatDate } from '@/lib/dates'
import { cn } from '@/lib/cn'

/** Campo data gg/mm/aaaa con scorciatoie Oggi / Ieri e calendario nativo. */
export function DateField({
  label = 'Data',
  value,
  onChange,
  today,
  max,
  className,
}: {
  label?: string
  value: string
  onChange: (day: string) => void
  today: string
  max?: string
  className?: string
}) {
  const yesterday = addDaysKey(today, -1)
  const chip = (target: string, text: string) => (
    <button
      type="button"
      aria-pressed={value === target}
      onClick={() => onChange(target)}
      className="touch-target min-h-10 rounded-full px-4 text-sm font-medium text-muted transition aria-pressed:bg-surface aria-pressed:text-text aria-pressed:shadow-soft"
    >
      {text}
    </button>
  )
  const isOther = value !== today && value !== yesterday
  return (
    <div className={cn('flex flex-col gap-1.5', className)}>
      <span className="text-sm font-medium text-muted">{label}</span>
      <div className="flex w-fit items-center rounded-full bg-surface-muted p-1">
        {chip(today, 'Oggi')}
        {chip(yesterday, 'Ieri')}
        <label
          className={cn(
            'relative flex min-h-10 cursor-pointer items-center gap-1.5 rounded-full px-4 text-sm font-medium text-muted transition',
            isOther && 'bg-surface text-text shadow-soft',
          )}
        >
          <CalendarDays className="size-4" aria-hidden />
          {isOther ? formatDate(value) : 'Altra data'}
          <input
            type="date"
            aria-label={label}
            value={value}
            max={max}
            onChange={(e) => e.target.value && onChange(e.target.value)}
            className="absolute inset-0 cursor-pointer opacity-0"
          />
        </label>
      </div>
    </div>
  )
}
