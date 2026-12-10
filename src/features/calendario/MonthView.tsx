import type { CalendarCategory, DayKey, ID } from '@/db/types'
import { cn } from '@/lib/cn'
import { formatTime, monthOfDay, WEEKDAY_SHORT } from '@/lib/dates'
import { eventColor } from './colors'
import { listedOn, monthGridDays, type Occurrence, textOn } from './layout'

/** Vista Mese: 6 settimane da lunedì, eventi a pillola (tutto il giorno) o con pallino (con orario). */
export function MonthView({
  date,
  today,
  occurrences,
  categories,
  maxPerDay,
  onOpenDay,
  onOpen,
}: {
  date: DayKey
  today: DayKey
  occurrences: Occurrence[]
  categories: Map<ID, CalendarCategory>
  maxPerDay: number
  onOpenDay: (d: DayKey) => void
  onOpen: (o: Occurrence) => void
}) {
  const month = monthOfDay(date)
  const days = monthGridDays(month)
  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="grid shrink-0 grid-cols-7 border-b border-border">
        {[1, 2, 3, 4, 5, 6, 7].map((w) => (
          <span
            key={w}
            className="py-2 text-center text-[11px] font-semibold tracking-wide text-muted uppercase"
          >
            {WEEKDAY_SHORT[w as 1]}
          </span>
        ))}
      </div>
      <div className="grid min-h-0 flex-1 grid-cols-7 grid-rows-6">
        {days.map((d, i) => {
          const list = occurrences
            .filter((o) => listedOn(o, d, days[0]))
            .sort((a, b) => Number(b.event.allDay) - Number(a.event.allDay))
          const shown = list.length > maxPerDay ? list.slice(0, maxPerDay - 1) : list
          const more = list.length - shown.length
          const out = monthOfDay(d) !== month
          return (
            <div
              key={d}
              className={cn(
                'flex min-h-0 min-w-0 flex-col gap-0.5 overflow-hidden border-border px-0.5 pb-1',
                i % 7 > 0 && 'border-l',
                i >= 7 && 'border-t',
              )}
            >
              <button
                type="button"
                onClick={() => onOpenDay(d)}
                aria-label={`Apri ${d}`}
                className={cn(
                  'mx-auto mt-1 flex size-6 shrink-0 items-center justify-center rounded-full text-xs font-medium tabular-nums md:size-7',
                  d === today
                    ? 'bg-calendario text-white'
                    : out
                      ? 'text-muted/70'
                      : 'hover:bg-surface-muted',
                )}
              >
                {Number(d.slice(8))}
              </button>
              {shown.map((o) => {
                const color = eventColor(o.event, categories)
                return o.event.allDay ? (
                  <button
                    key={o.key}
                    type="button"
                    onClick={() => onOpen(o)}
                    className="truncate rounded px-1 text-left text-[10px] font-medium md:text-xs"
                    style={{ background: color, color: textOn(color) }}
                  >
                    {o.event.title}
                  </button>
                ) : (
                  <button
                    key={o.key}
                    type="button"
                    onClick={() => onOpen(o)}
                    className="flex min-w-0 items-center gap-1 rounded px-0.5 text-left text-[10px] hover:bg-surface-muted md:px-1 md:text-xs"
                  >
                    <span
                      className="size-1.5 shrink-0 rounded-full md:size-2"
                      style={{ background: color }}
                    />
                    <span className="hidden shrink-0 text-muted tabular-nums md:inline">
                      {formatTime(o.start)}
                    </span>
                    <span className="truncate font-medium">{o.event.title}</span>
                  </button>
                )
              })}
              {more > 0 && (
                <button
                  type="button"
                  onClick={() => onOpenDay(d)}
                  className="truncate rounded px-1 text-left text-[10px] font-semibold text-muted hover:bg-surface-muted md:text-xs"
                >
                  +{more} {more === 1 ? 'altro' : 'altri'}
                </button>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}
