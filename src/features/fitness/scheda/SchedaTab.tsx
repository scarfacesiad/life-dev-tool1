import { useMemo, useState } from 'react'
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
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable'
import { restrictToVerticalAxis } from '@dnd-kit/modifiers'
import { CSS } from '@dnd-kit/utilities'
import {
  Archive,
  CalendarDays,
  ClipboardList,
  Dumbbell,
  GripVertical,
  Pencil,
  Play,
  Plus,
  RotateCcw,
  Sofa,
  Trash2,
} from 'lucide-react'
import {
  Button,
  Card,
  CardHeader,
  ConfirmDialog,
  EmptyState,
  Menu,
  Sheet,
  useToast,
} from '@/components/ui'
import type { Exercise, WorkoutDay, WorkoutPlan, WorkoutSession } from '@/db/types'
import { cn } from '@/lib/cn'
import { formatDate, formatTime, WEEKDAY_LETTER, weekdayOf } from '@/lib/dates'
import { useNow } from '@/lib/useNow'
import { useToday } from '@/lib/useToday'
import {
  activatePlan,
  createPlan,
  deleteDay,
  deleteExercise,
  deletePlan,
  renamePlan,
  reorderExercises,
  startSession,
  useActivePlan,
  useExercisesByDay,
  usePlanDays,
  usePlans,
  useSessions,
} from './api'
import { DayFormSheet, ExerciseFormSheet, PlanNameSheet } from './SchedaForms'
import { HistoryCard, LoadCard, MonthHeatmap, WeekCard } from './SchedaStats'
import {
  formatDuration,
  formatKg,
  formatReps,
  formatRest,
  isFinished,
  loggedExercises,
  plannedPerWeek,
  sessionSummary,
  workoutDayFor,
} from './stats'

const WEEKDAY_LONG = [
  '',
  'lunedì',
  'martedì',
  'mercoledì',
  'giovedì',
  'venerdì',
  'sabato',
  'domenica',
]

type DayForm = { day?: WorkoutDay } | null
type ExerciseForm = { dayId: string; exercise?: Exercise } | null

export function SchedaTab({ onOpenSession }: { onOpenSession: (id: string) => void }) {
  const today = useToday()
  const toast = useToast()
  const plan = useActivePlan()
  const plans = usePlans()
  const days = usePlanDays(plan?.id)
  const exercises = useExercisesByDay(days.map((d) => d.id))
  const sessions = useSessions()

  const [planSheet, setPlanSheet] = useState<'new' | 'rename' | null>(null)
  const [dayForm, setDayForm] = useState<DayForm>(null)
  const [exForm, setExForm] = useState<ExerciseForm>(null)
  const [chooser, setChooser] = useState(false)
  const [archived, setArchived] = useState(false)
  const [confirmPlanDelete, setConfirmPlanDelete] = useState<WorkoutPlan | null>(null)

  const suggestions = useMemo(() => {
    const names = new Map<string, string>()
    for (const e of loggedExercises(sessions)) names.set(e.key, e.name)
    for (const list of exercises.values())
      for (const e of list) names.set(e.name.toLowerCase(), e.name)
    return [...names.values()].sort((a, b) => a.localeCompare(b, 'it'))
  }, [sessions, exercises])

  const start = async (day: WorkoutDay) => {
    if (!(exercises.get(day.id) ?? []).length) {
      toast.show(`Aggiungi prima qualche esercizio a "${day.name}"`, { kind: 'warning' })
      return
    }
    setChooser(false)
    const s = await startSession(day, today)
    onOpenSession(s.id)
  }

  const savePlanName = async (name: string) => {
    if (planSheet === 'rename' && plan) await renamePlan(plan, name)
    else {
      await createPlan(name)
      setDayForm({})
    }
    setPlanSheet(null)
  }

  const removeDay = async (day: WorkoutDay) => {
    setDayForm(null)
    const undo = await deleteDay(day)
    toast.show(`"${day.name}" eliminato`, {
      action: { label: 'Annulla', onClick: () => void undo() },
    })
  }

  const removeExercise = async (e: Exercise) => {
    setExForm(null)
    const undo = await deleteExercise(e)
    toast.show(`"${e.name}" eliminato`, {
      action: { label: 'Annulla', onClick: () => void undo() },
    })
  }

  const removePlan = async (p: WorkoutPlan) => {
    setConfirmPlanDelete(null)
    const undo = await deletePlan(p)
    toast.show(`Scheda "${p.name}" eliminata`, {
      action: { label: 'Annulla', onClick: () => void undo() },
    })
  }

  const archivedPlans = plans.filter((p) => !p.active)
  const openSession = (s: WorkoutSession) => onOpenSession(s.id)

  if (plan === undefined) return null

  return (
    <>
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        <TodayCard
          today={today}
          plan={plan}
          days={days}
          exercises={exercises}
          sessions={sessions}
          onStart={start}
          onChoose={() => setChooser(true)}
          onOpen={openSession}
          onCreate={() => setPlanSheet('new')}
        />
        <WeekCard sessions={sessions} today={today} planned={plannedPerWeek(days)} />
        <MonthHeatmap sessions={sessions} today={today} onOpen={openSession} />

        <Card className="md:col-span-2">
          {plan ? (
            <>
              <CardHeader
                title={plan.name}
                subtitle={`Scheda attiva · ${days.length} ${days.length === 1 ? 'giorno' : 'giorni'}`}
                icon={<ClipboardList className="size-5 text-fitness" />}
                action={
                  <Menu
                    label="Azioni della scheda"
                    items={[
                      {
                        label: 'Rinomina',
                        icon: <Pencil className="size-4" />,
                        onSelect: () => setPlanSheet('rename'),
                      },
                      {
                        label: 'Nuova scheda',
                        icon: <Plus className="size-4" />,
                        onSelect: () => setPlanSheet('new'),
                      },
                      ...(archivedPlans.length
                        ? [
                            {
                              label: `Schede archiviate (${archivedPlans.length})`,
                              icon: <Archive className="size-4" />,
                              onSelect: () => setArchived(true),
                            },
                          ]
                        : []),
                      {
                        label: 'Elimina scheda',
                        icon: <Trash2 className="size-4" />,
                        danger: true,
                        onSelect: () => setConfirmPlanDelete(plan),
                      },
                    ]}
                  />
                }
              />
              {days.length === 0 ? (
                <EmptyState
                  className="py-6"
                  icon={<CalendarDays className="size-7" />}
                  title="Aggiungi i giorni di allenamento"
                  description='Es. "Giorno A – Push" il lunedì e il giovedì.'
                  actionLabel="Aggiungi giorno"
                  onAction={() => setDayForm({})}
                />
              ) : (
                <div className="grid gap-3 lg:grid-cols-2">
                  {days.map((d) => (
                    <DaySection
                      key={d.id}
                      day={d}
                      exercises={exercises.get(d.id) ?? []}
                      isToday={d.weekdays.includes(weekdayOf(today))}
                      onEdit={() => setDayForm({ day: d })}
                      onStart={() => void start(d)}
                      onAddExercise={() => setExForm({ dayId: d.id })}
                      onEditExercise={(e) => setExForm({ dayId: d.id, exercise: e })}
                    />
                  ))}
                </div>
              )}
              {days.length > 0 && (
                <Button
                  className="mt-4"
                  variant="secondary"
                  icon={<Plus className="size-4" />}
                  onClick={() => setDayForm({})}
                >
                  Aggiungi giorno
                </Button>
              )}
            </>
          ) : (
            <EmptyState
              icon={<ClipboardList className="size-7" />}
              title="Crea la tua scheda"
              description="Giorni di allenamento assegnati ai giorni della settimana, con esercizi, serie, ripetizioni, carichi e recuperi."
              actionLabel="Crea scheda"
              onAction={() => setPlanSheet('new')}
            />
          )}
          {!plan && archivedPlans.length > 0 && (
            <div className="text-center">
              <Button
                variant="ghost"
                size="sm"
                icon={<Archive className="size-4" />}
                onClick={() => setArchived(true)}
              >
                Schede archiviate ({archivedPlans.length})
              </Button>
            </div>
          )}
        </Card>

        <HistoryCard sessions={sessions} onOpen={openSession} />
        <LoadCard sessions={sessions} className="md:col-span-2 xl:col-span-3" />
      </div>

      <PlanNameSheet
        open={planSheet !== null}
        plan={planSheet === 'rename' ? (plan ?? undefined) : undefined}
        replacing={planSheet === 'new' && !!plan}
        onClose={() => setPlanSheet(null)}
        onSave={(n) => void savePlanName(n)}
      />
      {plan && (
        <DayFormSheet
          open={dayForm !== null}
          planId={plan.id}
          day={dayForm?.day}
          days={days}
          onClose={() => setDayForm(null)}
          onDelete={dayForm?.day ? () => void removeDay(dayForm.day!) : undefined}
        />
      )}
      <ExerciseFormSheet
        open={exForm !== null}
        dayId={exForm?.dayId ?? ''}
        exercise={exForm?.exercise}
        suggestions={suggestions}
        onClose={() => setExForm(null)}
        onDelete={exForm?.exercise ? () => void removeExercise(exForm.exercise!) : undefined}
      />

      <Sheet
        open={chooser}
        onClose={() => setChooser(false)}
        title="Scegli l'allenamento"
        size="sm"
      >
        <ul className="grid gap-2">
          {days.map((d) => {
            const list = exercises.get(d.id) ?? []
            return (
              <li key={d.id}>
                <button
                  type="button"
                  onClick={() => void start(d)}
                  className="flex min-h-14 w-full items-center gap-3 rounded-2xl bg-surface px-4 py-3 text-left shadow-soft transition active:scale-[0.99]"
                >
                  <Dumbbell className="size-5 shrink-0 text-fitness" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-semibold">{d.name}</span>
                    <span className="block text-xs text-muted">
                      {list.length} esercizi
                      {d.weekdays.length
                        ? ` · ${d.weekdays.map((w) => WEEKDAY_LETTER[w]).join(' ')}`
                        : ''}
                    </span>
                  </span>
                  <Play className="size-4 text-muted" />
                </button>
              </li>
            )
          })}
        </ul>
      </Sheet>

      <Sheet open={archived} onClose={() => setArchived(false)} title="Schede archiviate" size="sm">
        {archivedPlans.length === 0 ? (
          <p className="text-sm text-muted">Nessuna scheda in archivio.</p>
        ) : (
          <ul className="grid gap-2">
            {archivedPlans.map((p) => (
              <li
                key={p.id}
                className="flex items-center gap-2 rounded-2xl bg-surface px-4 py-3 shadow-soft"
              >
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-semibold">{p.name}</span>
                  {p.archivedAt && (
                    <span className="block text-xs text-muted">
                      Archiviata il {formatDate(p.archivedAt.slice(0, 10))}
                    </span>
                  )}
                </span>
                <Button
                  size="sm"
                  variant="secondary"
                  icon={<RotateCcw className="size-4" />}
                  onClick={async () => {
                    await activatePlan(p)
                    setArchived(false)
                    toast.show(`"${p.name}" è di nuovo la scheda attiva`, { kind: 'success' })
                  }}
                >
                  Riattiva
                </Button>
                <Menu
                  items={[
                    {
                      label: 'Elimina',
                      icon: <Trash2 className="size-4" />,
                      danger: true,
                      onSelect: () => setConfirmPlanDelete(p),
                    },
                  ]}
                />
              </li>
            ))}
          </ul>
        )}
      </Sheet>

      <ConfirmDialog
        open={confirmPlanDelete !== null}
        title="Eliminare la scheda?"
        message="Giorni ed esercizi della scheda verranno eliminati. Lo storico degli allenamenti resta."
        confirmLabel="Elimina"
        danger
        onConfirm={() => confirmPlanDelete && void removePlan(confirmPlanDelete)}
        onCancel={() => setConfirmPlanDelete(null)}
      />
    </>
  )
}

/** Card "Allenamento di oggi" (in corso / fatto / previsto / riposo). */
function TodayCard({
  today,
  plan,
  days,
  exercises,
  sessions,
  onStart,
  onChoose,
  onOpen,
  onCreate,
}: {
  today: string
  plan: WorkoutPlan | null
  days: WorkoutDay[]
  exercises: Map<string, Exercise[]>
  sessions: WorkoutSession[]
  onStart: (d: WorkoutDay) => void
  onChoose: () => void
  onOpen: (s: WorkoutSession) => void
  onCreate: () => void
}) {
  const inProgress = [...sessions].reverse().find((s) => !isFinished(s))
  const now = useNow(30000, !!inProgress)
  const weekday = weekdayOf(today)
  const planned = workoutDayFor(days, weekday)
  const doneToday = sessions.filter((s) => s.day === today && isFinished(s))
  const lastDone = doneToday[doneToday.length - 1]
  const list = planned ? (exercises.get(planned.id) ?? []) : []
  const totalSets = list.reduce((t, e) => t + e.sets, 0)

  const ghost =
    'inline-flex min-h-11 items-center rounded-full bg-white/15 px-5 text-sm font-semibold whitespace-nowrap transition hover:bg-white/25 active:scale-[0.97]'

  let label = 'Allenamento di oggi'
  let title: React.ReactNode
  let body: React.ReactNode
  let actions: React.ReactNode

  if (inProgress) {
    const done = inProgress.sets.filter((s) => s.done).length
    label = 'Allenamento in corso'
    title = inProgress.name
    body = `Da ${formatDuration((now - Date.parse(inProgress.startedAt)) / 60000)} · ${done}/${inProgress.sets.length} serie`
    actions = (
      <Button variant="light" icon={<Play className="size-4" />} onClick={() => onOpen(inProgress)}>
        Riprendi
      </Button>
    )
  } else if (lastDone) {
    const sum = sessionSummary(lastDone)
    label = 'Allenamento fatto ✓'
    title = lastDone.name
    body = `Alle ${formatTime(lastDone.startedAt)} · ${sum.minutes != null ? formatDuration(sum.minutes) : ''} · ${sum.setsDone} serie`
    actions = (
      <>
        <Button variant="light" onClick={() => onOpen(lastDone)}>
          Rivedi
        </Button>
        {days.length > 0 && (
          <button type="button" className={ghost} onClick={onChoose}>
            Allenati ancora
          </button>
        )}
      </>
    )
  } else if (!plan || days.length === 0) {
    title = 'Nessuna scheda'
    body = plan
      ? 'Aggiungi i giorni di allenamento alla scheda.'
      : 'Crea la tua scheda per vedere qui l’allenamento del giorno.'
    actions = !plan && (
      <Button variant="light" icon={<Plus className="size-4" />} onClick={onCreate}>
        Crea scheda
      </Button>
    )
  } else if (planned) {
    title = planned.name
    body = list.length ? (
      <>
        <span className="block">
          {list.length} esercizi · {totalSets} serie
        </span>
        <span className="mt-1 block truncate opacity-80">
          {list.map((e) => e.name).join(' · ')}
        </span>
      </>
    ) : (
      'Nessun esercizio in questo giorno: aggiungili nella scheda.'
    )
    actions = (
      <>
        <Button
          variant="light"
          icon={<Play className="size-4" />}
          onClick={() => onStart(planned)}
          disabled={!list.length}
        >
          Inizia allenamento
        </Button>
        {days.length > 1 && (
          <button type="button" className={ghost} onClick={onChoose}>
            Altro giorno
          </button>
        )}
      </>
    )
  } else {
    label = 'Oggi riposo'
    title = (
      <span className="flex items-center gap-2">
        <Sofa className="size-6" /> Giorno di recupero
      </span>
    )
    body = `Nessun allenamento previsto il ${WEEKDAY_LONG[weekday]}.`
    actions = (
      <Button variant="light" icon={<Dumbbell className="size-4" />} onClick={onChoose}>
        Allenati lo stesso
      </Button>
    )
  }

  return (
    <Card variant="accent" className="relative flex flex-col overflow-hidden">
      <div
        className="pointer-events-none absolute -top-16 -right-16 size-48 rounded-full border-[18px] border-white/10"
        aria-hidden
      />
      <div className="text-sm font-medium opacity-85">{label}</div>
      <h2 className="mt-1 text-2xl leading-tight font-semibold tracking-tight">{title}</h2>
      {body && <div className="mt-2 text-sm opacity-90">{body}</div>}
      {actions && <div className="mt-auto flex flex-wrap gap-2 pt-5">{actions}</div>}
    </Card>
  )
}

/** Un giorno della scheda con gli esercizi riordinabili. */
function DaySection({
  day,
  exercises,
  isToday,
  onEdit,
  onStart,
  onAddExercise,
  onEditExercise,
}: {
  day: WorkoutDay
  exercises: Exercise[]
  isToday: boolean
  onEdit: () => void
  onStart: () => void
  onAddExercise: () => void
  onEditExercise: (e: Exercise) => void
}) {
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 150, tolerance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  )
  const onDragEnd = (e: DragEndEvent) => {
    if (!e.over || e.active.id === e.over.id) return
    const ids = exercises.map((x) => x.id)
    void reorderExercises(
      arrayMove(ids, ids.indexOf(String(e.active.id)), ids.indexOf(String(e.over.id))),
    )
  }

  return (
    <section
      className={cn(
        'min-w-0 rounded-2xl bg-surface-muted p-3',
        isToday && 'ring-2 ring-fitness/50',
      )}
    >
      <div className="mb-2 flex items-start gap-2 pl-1">
        <div className="min-w-0 flex-1">
          <h4 className="truncate font-semibold">{day.name}</h4>
          <div className="mt-1 flex gap-1" aria-label="Giorni della settimana">
            {([1, 2, 3, 4, 5, 6, 7] as const).map((w) => (
              <span
                key={w}
                className={cn(
                  'flex size-6 items-center justify-center rounded-full text-[0.7rem] font-semibold',
                  day.weekdays.includes(w) ? 'bg-fitness text-white' : 'text-muted/70',
                )}
              >
                {WEEKDAY_LETTER[w]}
              </span>
            ))}
          </div>
        </div>
        <button
          type="button"
          aria-label={`Inizia ${day.name}`}
          title="Inizia allenamento"
          onClick={onStart}
          className="flex size-9 items-center justify-center rounded-full bg-fitness text-white transition active:scale-95"
        >
          <Play className="size-4" />
        </button>
        <button
          type="button"
          aria-label={`Modifica ${day.name}`}
          title="Modifica giorno"
          onClick={onEdit}
          className="flex size-9 items-center justify-center rounded-full text-muted transition hover:bg-surface"
        >
          <Pencil className="size-4" />
        </button>
      </div>

      {exercises.length > 0 && (
        <DndContext
          sensors={sensors}
          collisionDetection={closestCenter}
          modifiers={[restrictToVerticalAxis]}
          onDragEnd={onDragEnd}
        >
          <SortableContext
            items={exercises.map((e) => e.id)}
            strategy={verticalListSortingStrategy}
          >
            <ul className="grid gap-1.5">
              {exercises.map((e) => (
                <ExerciseRow key={e.id} exercise={e} onEdit={() => onEditExercise(e)} />
              ))}
            </ul>
          </SortableContext>
        </DndContext>
      )}
      <button
        type="button"
        onClick={onAddExercise}
        className="mt-1.5 flex min-h-11 w-full items-center justify-center gap-1.5 rounded-xl text-sm font-semibold text-muted transition hover:bg-surface hover:text-text"
      >
        <Plus className="size-4" /> Esercizio
      </button>
    </section>
  )
}

function ExerciseRow({ exercise: e, onEdit }: { exercise: Exercise; onEdit: () => void }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: e.id,
  })
  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={cn(
        'flex min-h-14 items-center gap-1 rounded-xl bg-surface pr-3',
        isDragging && 'relative z-10 shadow-soft ring-2 ring-accent/40',
      )}
    >
      <button
        type="button"
        aria-label={`Trascina "${e.name}" per riordinare`}
        className="flex h-11 w-8 shrink-0 cursor-grab touch-none items-center justify-center text-muted/60 active:cursor-grabbing"
        {...attributes}
        {...listeners}
      >
        <GripVertical className="size-4" />
      </button>
      <button type="button" onClick={onEdit} className="min-w-0 flex-1 py-2 text-left">
        <span className="block truncate text-sm font-semibold">{e.name}</span>
        <span className="block text-xs text-muted">
          {e.sets} × {formatReps(e.repsMin, e.repsMax)}
          {e.weightKg != null ? ` · ${formatKg(e.weightKg)}` : ''} · rec. {formatRest(e.restSec)}
        </span>
        {e.notes && <span className="block truncate text-xs text-muted/80 italic">{e.notes}</span>}
      </button>
    </li>
  )
}
