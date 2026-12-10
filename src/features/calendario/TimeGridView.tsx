import { useEffect, useMemo, useRef } from 'react'
import type { CalendarCategory, DayKey, ID } from '@/db/types'
import { cn } from '@/lib/cn'
import { formatTime, WEEKDAY_SHORT, weekdayOf } from '@/lib/dates'
import { eventColor, NOW_LINE_COLOR } from './colors'
import {
  allDayFor,
  daySegments,
  HOUR_PX,
  type Occurrence,
  type Segment,
  snapMinutes,
  textOn,
} from './layout'

const HOURS = Array.from({ length: 24 }, (_, h) => h)
const pxOf = (min: number) => (min / 60) * HOUR_PX

interface Props {
  days: DayKey[]
  today: DayKey
  now: Date
  occurrences: Occurrence[]
  categories: Map<ID, CalendarCategory>
  onOpenDay: (d: DayKey) => void
  onSlot: (d: DayKey, minutes: number) => void
  onOpen: (o: Occurrence) => void
}

/** Griglia oraria 00–24 (viste Giorno, 3 giorni, Settimana) in stile Google Calendar. */
export function TimeGridView({
  days,
  today,
  now,
  occurrences,
  categories,
  onOpenDay,
  onSlot,
  onOpen,
}: Props) {
  const scroller = useRef<HTMLDivElement>(null)
  const nowMin = now.getHours() * 60 + now.getMinutes()
  const showsToday = days.includes(today)
  const firstDay = days[0]

  // scroll automatico: un'ora prima di adesso (se oggi è visibile) o alle 07:00
  useEffect(() => {
    const el = scroller.current
    if (!el) return
    const target = showsToday ? nowMin - 90 : 7 * 60
    el.scrollTop = Math.max(0, pxOf(target))
    // solo quando cambia il periodo mostrato, non a ogni minuto
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [firstDay, days.length])

  const segments = useMemo(() => days.map((d) => daySegments(occurrences, d)), [days, occurrences])
  const allDay = useMemo(() => days.map((d) => allDayFor(occurrences, d)), [days, occurrences])
  const hasAllDay = allDay.some((l) => l.length > 0)
  const cols = { gridTemplateColumns: `repeat(${days.length}, minmax(0, 1fr))` }
  const single = days.length === 1

  return (
    <div className="flex h-full min-h-0 flex-col">
      {/* intestazione giorni */}
      <div className="flex shrink-0 overflow-hidden border-b border-border [scrollbar-gutter:stable]">
        <div className="w-12 shrink-0 md:w-14" />
        <div className="grid flex-1" style={cols}>
          {days.map((d, i) => {
            const isToday = d === today
            return (
              <div
                key={d}
                className={cn(
                  'flex min-w-0 flex-col pt-2',
                  single ? 'items-start pl-2' : 'items-center',
                )}
              >
                <span
                  className={cn(
                    'text-[11px] font-semibold tracking-wide uppercase',
                    isToday ? 'text-calendario' : 'text-muted',
                  )}
                >
                  {WEEKDAY_SHORT[weekdayOf(d)]}
                </span>
                <button
                  type="button"
                  onClick={() => onOpenDay(d)}
                  aria-label={`Apri ${d}`}
                  className={cn(
                    'mt-0.5 mb-2 flex size-9 items-center justify-center rounded-full text-lg font-medium tabular-nums transition md:size-11 md:text-2xl',
                    isToday ? 'bg-calendario text-white' : 'hover:bg-surface-muted',
                  )}
                >
                  {Number(d.slice(8))}
                </button>
                {/* riga "tutto il giorno" */}
                {hasAllDay && (
                  <div
                    className={cn(
                      'flex w-full flex-col gap-0.5 px-0.5 pb-1',
                      i > 0 && 'border-l border-border',
                    )}
                  >
                    {allDay[i].map((o) => {
                      const color = eventColor(o.event, categories)
                      return (
                        <button
                          key={o.key}
                          type="button"
                          onClick={() => onOpen(o)}
                          className="truncate rounded px-1.5 py-0.5 text-left text-xs font-medium"
                          style={{ background: color, color: textOn(color) }}
                        >
                          {o.event.title}
                        </button>
                      )
                    })}
                  </div>
                )}
              </div>
            )
          })}
        </div>
      </div>

      {/* corpo scorrevole */}
      <div
        ref={scroller}
        className="relative min-h-0 flex-1 overflow-y-auto [scrollbar-gutter:stable]"
      >
        <div className="relative flex" style={{ height: 24 * HOUR_PX }}>
          <div className="relative w-12 shrink-0 md:w-14">
            {HOURS.slice(1).map((h) => (
              <span
                key={h}
                className="absolute right-2 -translate-y-1/2 text-[10px] text-muted tabular-nums md:text-[11px]"
                style={{ top: h * HOUR_PX }}
              >
                {String(h).padStart(2, '0')}:00
              </span>
            ))}
          </div>
          <div
            className="relative grid flex-1"
            style={{
              ...cols,
              backgroundImage: `repeating-linear-gradient(to bottom, var(--ul-border) 0 1px, transparent 1px ${HOUR_PX}px)`,
            }}
          >
            {days.map((d, i) => (
              <div
                key={d}
                data-day={d}
                className="relative border-l border-border"
                onClick={(e) => {
                  if (e.target !== e.currentTarget) return
                  const rect = e.currentTarget.getBoundingClientRect()
                  onSlot(d, snapMinutes(((e.clientY - rect.top) / HOUR_PX) * 60))
                }}
              >
                {segments[i].map((s) => (
                  <EventBlock
                    key={s.occ.key}
                    s={s}
                    categories={categories}
                    onOpen={onOpen}
                    compact={days.length >= 5}
                  />
                ))}
                {d === today && (
                  <div
                    className="pointer-events-none absolute right-0 left-0 z-10"
                    style={{ top: pxOf(nowMin) }}
                    aria-label="Ora attuale"
                  >
                    <div className="h-0.5" style={{ background: NOW_LINE_COLOR }} />
                    <div
                      className="absolute -top-[5px] -left-[6px] size-3 rounded-full"
                      style={{ background: NOW_LINE_COLOR }}
                    />
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}

function EventBlock({
  s,
  categories,
  onOpen,
  compact,
}: {
  s: Segment
  categories: Map<ID, CalendarCategory>
  onOpen: (o: Occurrence) => void
  compact: boolean
}) {
  const { occ } = s
  const color = eventColor(occ.event, categories)
  const height = Math.max(pxOf(s.bottom - s.top) - 1, 16)
  const short = height < 34
  const time = `${formatTime(occ.start)} – ${formatTime(occ.end)}`
  return (
    <button
      type="button"
      onClick={() => onOpen(occ)}
      title={`${occ.event.title}\n${time}`}
      className={cn(
        'absolute z-[1] overflow-hidden rounded-md px-1.5 text-left leading-tight ring-1 ring-surface transition hover:z-[2] hover:shadow-md',
        short ? 'py-0' : 'py-1',
        s.cutStart && 'rounded-t-none',
        s.cutEnd && 'rounded-b-none',
      )}
      style={{
        top: pxOf(s.top),
        height,
        left: `calc(${(s.col / s.cols) * 100}% + 1px)`,
        width: `calc(${(s.span / s.cols) * 100}% - ${s.col + s.span === s.cols ? 6 : 2}px)`,
        background: color,
        color: textOn(color),
      }}
    >
      {short ? (
        <span className="block truncate text-[11px]">
          <span className="font-semibold">{occ.event.title}</span>
          {!compact && <span className="opacity-90">, {formatTime(occ.start)}</span>}
        </span>
      ) : (
        <>
          <span className="block truncate text-xs font-semibold">{occ.event.title}</span>
          <span className="block truncate text-[11px] opacity-90">{time}</span>
        </>
      )}
    </button>
  )
}
