import { useEffect, useMemo, useState } from 'react'
import {
  closestCenter,
  DndContext,
  KeyboardSensor,
  PointerSensor,
  TouchSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core'
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable'
import { restrictToVerticalAxis } from '@dnd-kit/modifiers'
import { useNavigate } from 'react-router-dom'
import {
  ArrowRight,
  CalendarDays,
  CalendarPlus,
  CalendarX2,
  Flame,
  ListChecks,
  Plus,
  Repeat,
  Sparkles,
} from 'lucide-react'
import { Button, Card, DayNavigator, EmptyState, ProgressBar, Stat } from '@/components/ui'
import { db } from '@/db/db'
import { useLive } from '@/db/hooks'
import type { CalendarEvent, DayKey, Todo } from '@/db/types'
import { unscheduleTodo } from '@/features/calendario/api'
import { addDaysKey, diffDays, formatDayShort, toDayKey } from '@/lib/dates'
import { fireConfetti } from '@/lib/confetti'
import { formatNumber } from '@/lib/numbers'
import { useToday } from '@/lib/useToday'
import {
  addTodo,
  completionByDay,
  completionRate,
  completionStreak,
  ensureRecurringForDay,
  moveTarget,
  moveTodo,
  reorderTodos,
  toggleTodo,
  useTodoHistory,
  useTodos,
} from './api'
import { PlanSheet } from './PlanSheet'
import { RecurrenceSheet } from './RecurrenceSheet'
import { TodoItem } from './TodoItem'

const toCalendarDay = (e: CalendarEvent) => toDayKey(new Date(e.start))

function moveLabelFor(target: DayKey, today: DayKey) {
  const d = diffDays(target, today)
  return d === 0
    ? 'Sposta a oggi'
    : d === 1
      ? 'Sposta a domani'
      : `Sposta a ${formatDayShort(target)}`
}

export function TodoTab() {
  const today = useToday()
  const [day, setDay] = useState(today)
  const todos = useTodos(day)
  const yesterdayTodos = useTodos(addDaysKey(today, -1))
  const history = useTodoHistory()
  const [newTitle, setNewTitle] = useState('')
  const [recOpen, setRecOpen] = useState(false)
  const [planning, setPlanning] = useState<Todo | null>(null)
  const navigate = useNavigate()
  const todoIds = todos.map((t) => t.id).join(',')
  const blocks = useLive(
    async () => {
      const list = todoIds
        ? await db.events.where('todoId').anyOf(todoIds.split(',')).toArray()
        : []
      return new Map(list.map((e) => [e.todoId as string, e]))
    },
    [todoIds],
    new Map<string, CalendarEvent>(),
  )

  const isPast = day < today
  const target = moveTarget(day, today)
  const moveLabel = moveLabelFor(target, today)

  useEffect(() => {
    if (day >= today) ensureRecurringForDay(day)
  }, [day, today])

  const counted = todos.filter((t) => t.status !== 'moved')
  const doneCount = counted.filter((t) => t.status === 'done').length
  const openTodos = counted.filter((t) => t.status === 'open')
  const progress = counted.length ? doneCount / counted.length : 0
  const allDone = counted.length > 0 && doneCount === counted.length
  const yesterdayOpen = day === today ? yesterdayTodos.filter((t) => t.status === 'open') : []

  const stats = useMemo(() => {
    const map = completionByDay(history)
    return { streak: completionStreak(map, today), rate: completionRate(map, today, 30) }
  }, [history, today])

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 150, tolerance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  )

  const onDragEnd = (e: DragEndEvent) => {
    if (!e.over || e.active.id === e.over.id) return
    const ids = todos.map((t) => t.id)
    const next = arrayMove(ids, ids.indexOf(String(e.active.id)), ids.indexOf(String(e.over.id)))
    reorderTodos(next)
  }

  const onToggle = async (t: Todo) => {
    const willComplete = t.status !== 'done'
    await toggleTodo(t)
    if (willComplete && openTodos.length === 1 && openTodos[0].id === t.id) fireConfetti()
  }

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!newTitle.trim()) return
    await addTodo(day, newTitle)
    setNewTitle('')
  }

  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
      <div className="min-w-0">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <DayNavigator day={day} today={today} onChange={setDay} />
          <Button
            size="sm"
            variant="secondary"
            icon={<Repeat className="size-4" />}
            onClick={() => setRecOpen(true)}
          >
            Ricorrenti
          </Button>
        </div>

        {/* Card progresso (stile "You're 45% to your daily goal") */}
        <Card variant={allDone ? 'accent' : 'muted'} className="mb-4">
          <div className="flex items-start justify-between gap-4">
            <p className="text-xl leading-snug font-medium">
              {counted.length === 0
                ? isPast
                  ? 'Nessuna to-do in questo giorno'
                  : 'Pianifica la giornata'
                : allDone
                  ? 'Tutto fatto! Giornata chiusa 🎉'
                  : isPast
                    ? `Completate ${doneCount} su ${counted.length}`
                    : `Hai fatto ${doneCount} su ${counted.length}`}
            </p>
            <span className="text-2xl font-bold tabular-nums">{Math.round(progress * 100)}%</span>
          </div>
          <ProgressBar
            className="mt-4"
            height="lg"
            value={progress}
            color={allDone ? 'surface' : 'success'}
            label="Avanzamento to-do"
          />
        </Card>

        {yesterdayOpen.length > 0 && (
          <Card variant="solid" className="mb-4 flex flex-wrap items-center gap-3 p-4">
            <p className="flex-1 text-sm">
              Ieri{' '}
              {yesterdayOpen.length === 1
                ? 'è rimasta 1 to-do'
                : `sono rimaste ${yesterdayOpen.length} to-do`}{' '}
              non completate.
            </p>
            <Button
              size="sm"
              icon={<ArrowRight className="size-4" />}
              onClick={async () => {
                for (const t of yesterdayOpen) await moveTodo(t, today)
              }}
            >
              Sposta a oggi
            </Button>
          </Card>
        )}

        {isPast && openTodos.length > 1 && (
          <div className="mb-3 flex justify-end">
            <Button
              size="sm"
              variant="secondary"
              icon={<ArrowRight className="size-4" />}
              onClick={async () => {
                for (const t of openTodos) await moveTodo(t, target)
              }}
            >
              {moveLabel.replace('Sposta', 'Sposta tutte')}
            </Button>
          </div>
        )}

        {todos.length === 0 ? (
          <Card padded={false}>
            <EmptyState
              icon={<ListChecks className="size-7" />}
              title={isPast ? 'Niente da mostrare' : 'Nessuna to-do'}
              description={
                isPast
                  ? 'In questo giorno non avevi to-do.'
                  : 'Aggiungi la prima qui sotto. Puoi preparare quelle di domani già stasera.'
              }
            />
          </Card>
        ) : (
          <DndContext
            sensors={sensors}
            collisionDetection={closestCenter}
            onDragEnd={onDragEnd}
            modifiers={[restrictToVerticalAxis]}
          >
            <SortableContext items={todos.map((t) => t.id)} strategy={verticalListSortingStrategy}>
              <ul className="grid gap-2">
                {todos.map((t) => (
                  <TodoItem
                    key={t.id}
                    todo={t}
                    isPast={isPast}
                    moveLabel={moveLabel}
                    onToggle={() => onToggle(t)}
                    onMove={() => moveTodo(t, target)}
                    scheduled={blocks.get(t.id)}
                    extraMenu={
                      blocks.get(t.id)
                        ? [
                            {
                              label: 'Vedi nel calendario',
                              icon: <CalendarDays className="size-4" />,
                              onSelect: () =>
                                navigate(`/calendario?v=day&d=${toCalendarDay(blocks.get(t.id)!)}`),
                            },
                            {
                              label: 'Togli dal calendario',
                              icon: <CalendarX2 className="size-4" />,
                              onSelect: () =>
                                void unscheduleTodo({ id: t.id, eventId: blocks.get(t.id)!.id }),
                            },
                          ]
                        : t.status === 'open' && !isPast
                          ? [
                              {
                                label: 'Pianifica',
                                icon: <CalendarPlus className="size-4" />,
                                onSelect: () => setPlanning(t),
                              },
                            ]
                          : []
                    }
                  />
                ))}
              </ul>
            </SortableContext>
          </DndContext>
        )}

        <form onSubmit={submit} className="mt-3 flex gap-2">
          <input
            aria-label="Nuova to-do"
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
            placeholder={
              day === addDaysKey(today, 1)
                ? 'Aggiungi una to-do per domani…'
                : 'Aggiungi una to-do…'
            }
            className="min-h-12 min-w-0 flex-1 rounded-full border border-border bg-surface px-5 outline-none focus:border-accent focus:ring-2 focus:ring-accent/25"
          />
          <Button
            type="submit"
            size="lg"
            icon={<Plus className="size-5" />}
            disabled={!newTitle.trim()}
            aria-label="Aggiungi to-do"
          >
            <span className="hidden sm:inline">Aggiungi</span>
          </Button>
        </form>
      </div>

      <aside className="grid content-start gap-4 sm:grid-cols-2 lg:grid-cols-1">
        <Card>
          <div className="flex items-center gap-2 text-sm text-muted">
            <Flame className="size-4 text-accent" aria-hidden /> Streak al 100%
          </div>
          <Stat
            className="mt-1"
            label=""
            value={stats.streak}
            unit={stats.streak === 1 ? ' giorno' : ' giorni'}
            hint="giorni di fila con tutte le to-do fatte"
          />
        </Card>
        <Card>
          <div className="flex items-center gap-2 text-sm text-muted">
            <Sparkles className="size-4 text-success" aria-hidden /> Ultimi 30 giorni
          </div>
          <Stat
            className="mt-1"
            label=""
            value={stats.rate == null ? '—' : `${formatNumber(stats.rate * 100, 0)}%`}
            hint="dei giorni chiusi al 100%"
          />
        </Card>
      </aside>

      <PlanSheet todo={planning} onClose={() => setPlanning(null)} />
      <RecurrenceSheet open={recOpen} onClose={() => setRecOpen(false)} today={today} />
    </div>
  )
}
