import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { ChevronDown, ChevronLeft, ChevronRight, Layers, Plus } from 'lucide-react'
import { Button, Card, IconButton, Sheet, useToast } from '@/components/ui'
import { db } from '@/db/db'
import { useSetting } from '@/db/settings'
import type { CalendarCategory, DayKey, ID, Todo } from '@/db/types'
import { toggleTodo } from '@/features/personale/todo/api'
import { cn } from '@/lib/cn'
import { formatTime, parseDay } from '@/lib/dates'
import { useNow } from '@/lib/useNow'
import { DESKTOP_QUERY, useMediaQuery } from '@/lib/useMediaQuery'
import { AgendaView } from './AgendaView'
import {
  applyEdit,
  createEvent,
  deleteOccurrence,
  type EventInput,
  eventTimes,
  moveOccurrence,
  patchFromInput,
  repeatOf,
  type Scope,
  scheduleTodo,
  setCategoryVisible,
  type Undo,
  useCalendarCategories,
  useEventsInRange,
  useLinkedTodos,
} from './api'
import { EventDetail, EventForm, ScopeDialog } from './EventSheets'
import { draftFromOccurrence, type EventDraft, newDraft } from './events'
import {
  type Anchor,
  calendarToday,
  type CalendarView,
  daysRangeIso,
  ghostOccurrence,
  type Occurrence,
  occurrencesInRange,
  shiftDate,
  VIEW_LABELS,
  viewDays,
  viewTitle,
} from './layout'
import { MiniMonth } from './MiniMonth'
import { MonthView } from './MonthView'
import { QuickEvent } from './QuickEvent'
import { isRecurring, NO_REPEAT, type Repeat, sameRepeat } from './recurrence'
import { TimeGridView } from './TimeGridView'
import { TodoDock } from './TodoDock'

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

  const linked = useLinkedTodos(occurrences.map((o) => o.event.todoId).filter((x): x is ID => !!x))
  const todoById = new Map(linked.filter((t): t is Todo => !!t).map((t) => [t.id, t]))
  const doneEventIds = new Set(
    occurrences
      .filter((o) => o.event.todoId && todoById.get(o.event.todoId)?.status === 'done')
      .map((o) => o.event.id),
  )

  const toast = useToast()
  const [viewing, setViewing] = useState<{ occ: Occurrence; repeat: Repeat } | null>(null)
  const [draft, setDraft] = useState<EventDraft | null>(null)
  const [quick, setQuick] = useState<{ draft: EventDraft; at: Anchor } | null>(null)
  const [scopeReq, setScopeReq] = useState<{
    title: string
    allowThis: boolean
    resolve: (s: Scope | null) => void
  } | null>(null)
  const [dragTodo, setDragTodo] = useState<Todo | null>(null)
  const [miniOpen, setMiniOpen] = useState(false)
  const [calsOpen, setCalsOpen] = useState(false)

  const defaultCat = defaultCategoryId && catMap.has(defaultCategoryId) ? defaultCategoryId : null
  const draftAt = (day: DayKey) => {
    const start = day === today ? Math.min(23 * 60, (now.getHours() + 1) * 60) : 9 * 60
    return newDraft(day, start, start + 60, defaultCat)
  }

  const askScope = (title: string, allowThis: boolean) =>
    new Promise<Scope | null>((resolve) => setScopeReq({ title, allowThis, resolve }))

  const undoToast = (msg: string, undo: Undo) =>
    toast.show(msg, { action: { label: 'Annulla', onClick: () => void undo() } })

  const openOccurrence = async (o: Occurrence) =>
    setViewing({ occ: o, repeat: await repeatOf(o.event) })

  const editOccurrence = async (o: Occurrence) => {
    const repeat = await repeatOf(o.event)
    setViewing(null)
    setDraft(draftFromOccurrence(o, repeat))
  }

  const removeOccurrence = async (o: Occurrence) => {
    let scope: Scope = 'all'
    if (isRecurring(o.event)) {
      const s = await askScope('Elimina evento ricorrente', true)
      if (!s) return
      scope = s
    }
    const undo = await deleteOccurrence({ event: o.event, start: o.start }, scope)
    setViewing(null)
    undoToast('Evento eliminato', undo)
  }

  const submitForm = async (input: EventInput, d: EventDraft) => {
    if (!d.target) {
      await createEvent(patchFromInput(input))
      toast.show('Evento creato', { kind: 'success' })
      return true
    }
    let scope: Scope = 'all'
    if (isRecurring(d.target.event)) {
      const changed = !sameRepeat(d.initialRepeat ?? NO_REPEAT, input.repeat, parseDay(input.day))
      const s = await askScope('Modifica evento ricorrente', !changed)
      if (!s) return false
      scope = s
    }
    undoToast('Evento aggiornato', await applyEdit(d.target, patchFromInput(input), scope))
    return true
  }

  const moveTo = async (o: Occurrence, start: Date, end: Date) => {
    let scope: Scope = 'all'
    if (isRecurring(o.event)) {
      const s = await askScope('Modifica evento ricorrente', true)
      if (!s) return false
      scope = s
    }
    const undo = await moveOccurrence({ event: o.event, start: o.start }, start, end, scope)
    undoToast(
      start.getTime() === o.start.getTime()
        ? `Ora finisce alle ${formatTime(end)}`
        : `Evento spostato alle ${formatTime(start)}`,
      undo,
    )
    return true
  }

  const saveQuick = async () => {
    if (!quick) return
    await createEvent(patchFromInput(quick.draft))
    setQuick(null)
    toast.show('Evento creato', { kind: 'success' })
  }

  const dropTodo = async (id: ID, start: Date) => {
    const t = await db.todos.get(id)
    if (!t) return
    await scheduleTodo(t, start, 60, defaultCat)
    toast.show(`“${t.title}” pianificata alle ${formatTime(start)}`, { kind: 'success' })
  }

  const ghosts = useMemo(() => {
    if (!quick) return []
    const t = eventTimes(quick.draft)
    return [
      ghostOccurrence(
        '__quick',
        quick.draft.title.trim() || '(Senza titolo)',
        new Date(t.start),
        new Date(t.end),
        quick.draft.categoryId,
      ),
    ]
  }, [quick])

  const openDay = (d: DayKey) => go({ v: 'day', d })
  const title = viewTitle(view, date)
  const grid = view !== 'month' && view !== 'agenda'

  const body =
    view === 'month' ? (
      <MonthView
        date={date}
        today={today}
        occurrences={occurrences}
        categories={catMap}
        maxPerDay={desktop ? 4 : 3}
        onOpenDay={openDay}
        onOpen={(o) => void openOccurrence(o)}
      />
    ) : view === 'agenda' ? (
      <AgendaView
        days={days}
        today={today}
        occurrences={occurrences}
        categories={catMap}
        onOpenDay={openDay}
        onOpen={(o) => void openOccurrence(o)}
      />
    ) : (
      <TimeGridView
        days={days}
        today={today}
        now={now}
        occurrences={occurrences}
        categories={catMap}
        ghosts={ghosts}
        doneEventIds={doneEventIds}
        dragTodoTitle={dragTodo?.title ?? null}
        onOpenDay={openDay}
        onCreate={(d, s, e, at) => setQuick({ draft: newDraft(d, s, e, defaultCat), at })}
        onOpen={(o) => void openOccurrence(o)}
        onChange={moveTo}
        onDropTodo={(id, start) => void dropTodo(id, start)}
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
              onClick={() => setDraft(draftAt(date))}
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
              onClick={() => setDraft(draftAt(date))}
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
            {grid && <TodoDock onDragTodo={setDragTodo} />}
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
        occurrence={viewing?.occ ?? null}
        repeat={viewing?.repeat ?? NO_REPEAT}
        todo={viewing?.occ.event.todoId ? todoById.get(viewing.occ.event.todoId) : undefined}
        categories={catMap}
        onClose={() => setViewing(null)}
        onEdit={(o) => void editOccurrence(o)}
        onDelete={(o) => void removeOccurrence(o)}
        onToggleTodo={(t) => void toggleTodo(t)}
      />
      <EventForm
        draft={draft}
        categories={categoriesAll}
        onClose={() => setDraft(null)}
        onSubmit={submitForm}
      />
      <QuickEvent
        draft={quick?.draft ?? null}
        anchor={quick?.at ?? null}
        desktop={desktop}
        categories={categoriesAll}
        onChange={(d) => setQuick((q) => (q ? { ...q, draft: d } : q))}
        onClose={() => setQuick(null)}
        onSave={() => void saveQuick()}
        onMore={() => {
          if (quick) setDraft(quick.draft)
          setQuick(null)
        }}
      />
      <ScopeDialog request={scopeReq} onClose={() => setScopeReq(null)} />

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
