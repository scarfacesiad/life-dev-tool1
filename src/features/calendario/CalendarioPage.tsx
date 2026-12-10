import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { ChevronDown, ChevronLeft, ChevronRight, Layers, Plus } from 'lucide-react'
import { Button, Card, IconButton, Sheet } from '@/components/ui'
import { useSetting } from '@/db/settings'
import type { CalendarCategory, CalendarEvent, DayKey } from '@/db/types'
import { cn } from '@/lib/cn'
import { minutesToTime } from '@/lib/time'
import { useNow } from '@/lib/useNow'
import { DESKTOP_QUERY, useMediaQuery } from '@/lib/useMediaQuery'
import { AgendaView } from './AgendaView'
import { setCategoryVisible, useCalendarCategories, useEventsInRange } from './api'
import { EventDetail, EventForm } from './EventSheets'
import { draftFromEvent, type EventDraft } from './events'
import {
  calendarToday,
  type CalendarView,
  daysRangeIso,
  occurrencesInRange,
  shiftDate,
  VIEW_LABELS,
  viewDays,
  viewTitle,
} from './layout'
import { MiniMonth } from './MiniMonth'
import { MonthView } from './MonthView'
import { TimeGridView } from './TimeGridView'

const VIEWS = Object.keys(VIEW_LABELS) as CalendarView[]
const isView = (v: string | null): v is CalendarView => !!v && (VIEWS as string[]).includes(v)
const isDay = (d: string | null): d is DayKey => !!d && /^\d{4}-\d{2}-\d{2}$/.test(d)

export default function CalendarioPage() {
  const nowMs = useNow(60_000)
  const now = new Date(nowMs)
  const today = calendarToday(now)
  const desktop = useMediaQuery(DESKTOP_QUERY)
  const wide = useMediaQuery('(min-width: 1024px)')
  const [params, setParams] = useSearchParams()
  const view: CalendarView = isView(params.get('v'))
    ? (params.get('v') as CalendarView)
    : desktop
      ? 'week'
      : '3days'
  const date: DayKey = isDay(params.get('d')) ? params.get('d')! : today
  const go = (patch: { v?: CalendarView; d?: DayKey }) =>
    setParams({ v: patch.v ?? view, d: patch.d ?? date }, { replace: true })

  const categoriesAll = useCalendarCategories()
  const catMap = useMemo(() => new Map(categoriesAll.map((c) => [c.id, c])), [categoriesAll])
  const hidden = useMemo(
    () => new Set(categoriesAll.filter((c) => !c.visible).map((c) => c.id)),
    [categoriesAll],
  )
  const { defaultCategoryId } = useSetting('calendar')

  const days = viewDays(view, date)
  const { from, to } = daysRangeIso(days)
  const events = useEventsInRange(from, to)
  const occurrences = occurrencesInRange(events, from, to).filter(
    (o) => !o.event.categoryId || !hidden.has(o.event.categoryId),
  )

  const [viewing, setViewing] = useState<CalendarEvent | null>(null)
  const [draft, setDraft] = useState<EventDraft | null>(null)
  const [miniOpen, setMiniOpen] = useState(false)
  const [calsOpen, setCalsOpen] = useState(false)

  const newDraft = (day: DayKey, startMin?: number): EventDraft => {
    const start =
      startMin ?? (day === today ? Math.min(23 * 60, (now.getHours() + 1) * 60) : 9 * 60)
    return {
      title: '',
      allDay: false,
      day,
      endDay: day,
      startTime: minutesToTime(start),
      endTime: minutesToTime(start + 60),
      categoryId: defaultCategoryId && catMap.has(defaultCategoryId) ? defaultCategoryId : null,
      description: '',
    }
  }

  const openDay = (d: DayKey) => go({ v: 'day', d })
  const title = viewTitle(view, date)

  const body =
    view === 'month' ? (
      <MonthView
        date={date}
        today={today}
        occurrences={occurrences}
        categories={catMap}
        maxPerDay={desktop ? 4 : 3}
        onOpenDay={openDay}
        onOpen={(o) => setViewing(o.event)}
      />
    ) : view === 'agenda' ? (
      <AgendaView
        days={days}
        today={today}
        occurrences={occurrences}
        categories={catMap}
        onOpenDay={openDay}
        onOpen={(o) => setViewing(o.event)}
      />
    ) : (
      <TimeGridView
        days={days}
        today={today}
        now={now}
        occurrences={occurrences}
        categories={catMap}
        onOpenDay={openDay}
        onSlot={(d, m) => setDraft(newDraft(d, m))}
        onOpen={(o) => setViewing(o.event)}
      />
    )

  return (
    <div className="flex flex-col gap-3 md:gap-4">
      {/* header stile Google Calendar */}
      <header className="flex flex-wrap items-center gap-2 md:pr-40">
        <Button
          variant="light"
          size="sm"
          className="border border-border shadow-none"
          onClick={() => go({ d: today })}
        >
          Oggi
        </Button>
        <div className="flex">
          <IconButton
            label="Precedente"
            size="sm"
            variant="ghost"
            onClick={() => go({ d: shiftDate(view, date, -1) })}
          >
            <ChevronLeft className="size-5" />
          </IconButton>
          <IconButton
            label="Successivo"
            size="sm"
            variant="ghost"
            onClick={() => go({ d: shiftDate(view, date, 1) })}
          >
            <ChevronRight className="size-5" />
          </IconButton>
        </div>
        <button
          type="button"
          onClick={() => !wide && setMiniOpen(true)}
          className={cn(
            'flex min-w-0 items-center gap-1 text-xl font-semibold tracking-tight md:text-2xl',
            wide && 'cursor-default',
          )}
        >
          <span className="truncate">{title}</span>
          {!wide && <ChevronDown className="size-5 shrink-0 text-muted" />}
        </button>
        <div className="ml-auto flex items-center gap-2">
          {!wide && (
            <IconButton
              label="Calendari"
              size="sm"
              variant="ghost"
              onClick={() => setCalsOpen(true)}
            >
              <Layers className="size-5" />
            </IconButton>
          )}
          <label className="relative">
            <span className="sr-only">Vista</span>
            <select
              value={view}
              onChange={(e) => go({ v: e.target.value as CalendarView })}
              className="min-h-9 cursor-pointer appearance-none rounded-full border border-border bg-surface py-1 pr-8 pl-4 text-sm font-semibold"
            >
              {VIEWS.map((v) => (
                <option key={v} value={v}>
                  {VIEW_LABELS[v]}
                </option>
              ))}
            </select>
            <ChevronDown className="pointer-events-none absolute top-1/2 right-2.5 size-4 -translate-y-1/2 text-muted" />
          </label>
          {!wide && (
            <IconButton
              label="Nuovo evento"
              size="sm"
              variant="primary"
              onClick={() => setDraft(newDraft(date))}
            >
              <Plus className="size-5" />
            </IconButton>
          )}
        </div>
      </header>

      <div className="flex gap-6">
        {wide && (
          <aside className="flex w-60 shrink-0 flex-col gap-6">
            <Button
              variant="light"
              size="lg"
              className="self-start pr-7"
              icon={<Plus className="size-6 text-accent" />}
              onClick={() => setDraft(newDraft(date))}
            >
              Crea
            </Button>
            <MiniMonth
              selected={date}
              today={today}
              highlight={view === 'month' ? [] : days.slice(0, 7)}
              onSelect={(d) => go({ d })}
            />
            <CategoryList categories={categoriesAll} />
          </aside>
        )}
        <Card
          padded={false}
          className="h-[calc(100dvh-14.5rem)] min-h-[26rem] flex-1 overflow-hidden md:h-[calc(100dvh-8.5rem)]"
        >
          {body}
        </Card>
      </div>

      <EventDetail
        event={viewing}
        categories={catMap}
        onClose={() => setViewing(null)}
        onEdit={(e) => {
          setViewing(null)
          setDraft(draftFromEvent(e))
        }}
      />
      <EventForm draft={draft} categories={categoriesAll} onClose={() => setDraft(null)} />

      <Sheet open={miniOpen} onClose={() => setMiniOpen(false)} title="Vai a una data" size="sm">
        <MiniMonth
          selected={date}
          today={today}
          onSelect={(d) => {
            go({ d })
            setMiniOpen(false)
          }}
        />
      </Sheet>
      <Sheet open={calsOpen} onClose={() => setCalsOpen(false)} title="I miei calendari" size="sm">
        <CategoryList categories={categoriesAll} hideTitle />
      </Sheet>
    </div>
  )
}

/** Categorie con checkbox colorata per mostrarle/nasconderle. */
function CategoryList({
  categories,
  hideTitle,
}: {
  categories: CalendarCategory[]
  hideTitle?: boolean
}) {
  return (
    <div>
      {!hideTitle && <h3 className="mb-1 px-2 text-sm font-semibold">I miei calendari</h3>}
      <ul>
        {categories.map((c) => (
          <li key={c.id}>
            <label className="flex min-h-9 cursor-pointer items-center gap-3 rounded-xl px-2 text-sm hover:bg-surface-muted">
              <input
                type="checkbox"
                checked={c.visible}
                onChange={(e) => void setCategoryVisible(c, e.target.checked)}
                className="size-4.5 cursor-pointer rounded"
                style={{ accentColor: c.color }}
              />
              {c.name}
            </label>
          </li>
        ))}
      </ul>
    </div>
  )
}
