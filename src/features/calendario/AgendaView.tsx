import { CalendarDays } from 'lucide-react'
import { EmptyState } from '@/components/ui'
import type { CalendarCategory, DayKey, ID } from '@/db/types'
import { cn } from '@/lib/cn'
import { formatDayShort, formatTime, WEEKDAY_SHORT, weekdayOf } from '@/lib/dates'
import { eventColor } from './colors'
import { AGENDA_DAYS, listedOn, type Occurrence } from './layout'

/** Vista Programma: elenco degli eventi dei prossimi 30 giorni, raggruppati per giorno. */
export function AgendaView({
  days,
  today,
  occurrences,
  categories,
  onOpenDay,
  onOpen,
}: {
  days: DayKey[]
  today: DayKey
  occurrences: Occurrence[]
  categories: Map<ID, CalendarCategory>
  onOpenDay: (d: DayKey) => void
  onOpen: (o: Occurrence) => void
}) {
  const groups = days
    .map((d) => ({ day: d, list: occurrences.filter((o) => listedOn(o, d, days[0])) }))
    .filter((g) => g.list.length > 0)

  if (!groups.length)
    return (
      <div className="flex h-full items-center justify-center">
        <EmptyState
          icon={<CalendarDays className="size-7" />}
          title="Nessun evento"
          description={`Niente in programma nei ${AGENDA_DAYS} giorni dal ${formatDayShort(days[0])}.`}
        />
      </div>
    )

  return (
    <div className="h-full overflow-y-auto px-2 py-2 md:px-4">
      {groups.map(({ day, list }) => (
        <div key={day} className="flex gap-2 border-b border-border py-2 last:border-b-0 md:gap-4">
          <button
            type="button"
            onClick={() => onOpenDay(day)}
            className="flex w-16 shrink-0 items-start gap-1.5 pt-1 text-left md:w-28"
          >
            <span
              className={cn(
                'flex size-8 items-center justify-center rounded-full text-lg font-medium tabular-nums',
                day === today && 'bg-calendario text-white',
              )}
            >
              {Number(day.slice(8))}
            </span>
            <span className="pt-1.5 text-[11px] font-semibold text-muted uppercase">
              {formatDayShort(day).split(' ')[1]}, {WEEKDAY_SHORT[weekdayOf(day)]}
            </span>
          </button>
          <ul className="min-w-0 flex-1">
            {list.map((o) => (
              <li key={o.key}>
                <button
                  type="button"
                  onClick={() => onOpen(o)}
                  className="flex w-full items-center gap-3 rounded-xl px-2 py-2 text-left text-sm hover:bg-surface-muted"
                >
                  <span
                    className="size-2.5 shrink-0 rounded-full"
                    style={{ background: eventColor(o.event, categories) }}
                  />
                  <span className="w-24 shrink-0 text-muted tabular-nums md:w-32">
                    {o.event.allDay
                      ? 'Tutto il giorno'
                      : `${formatTime(o.start)} – ${formatTime(o.end)}`}
                  </span>
                  <span className="min-w-0 flex-1 truncate font-medium">{o.event.title}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  )
}
