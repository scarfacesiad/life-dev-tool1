import { useEffect, useState } from 'react'
import {
  AlertTriangle,
  Archive,
  ArrowLeft,
  Link2,
  Check,
  CheckCircle2,
  ChevronRight,
  Pencil,
  Plus,
  RotateCcw,
  Timer,
  Trash2,
  X,
} from 'lucide-react'
import {
  Badge,
  Button,
  Card,
  ConfirmDialog,
  IconButton,
  Menu,
  ProgressBar,
  ProgressRing,
  useToast,
  type MenuItem,
} from '@/components/ui'
import type { DayKey, Goal, ID } from '@/db/types'
import { formatDate, formatMonth } from '@/lib/dates'
import { formatNumber, parseDecimal } from '@/lib/numbers'
import { fireConfetti } from '@/lib/confetti'
import { cn } from '@/lib/cn'
import {
  deleteGoal,
  newStep,
  restoreGoal,
  setCurrentValue,
  setStatus,
  setSteps,
  toggleStep,
  useGoalPeriods,
} from './api'
import {
  CAP_TONE_TOKEN,
  capExceeded,
  capTone,
  capUsage,
  isCap,
  isKnownSource,
  isMonthlyMoney,
  SOURCE_META,
} from './linked'
import { progressText, withUnit } from './format'
import {
  AREA_META,
  countedChildren,
  daysLeft,
  daysLeftLabel,
  goalProgress,
  HORIZON_META,
  isOverdue,
  progressCount,
  sortGoals,
  type ChildrenMap,
} from './stats'

export function GoalDetail({
  goal,
  children,
  byId,
  today,
  onClose,
  onSelect,
  onEdit,
  onAddChild,
}: {
  goal: Goal
  children: ChildrenMap
  byId: Map<ID, Goal>
  today: DayKey
  onClose: () => void
  onSelect: (id: ID) => void
  onEdit: (g: Goal) => void
  onAddChild: (g: Goal) => void
}) {
  const toast = useToast()
  const [confirmDelete, setConfirmDelete] = useState(false)

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !document.querySelector('[role="dialog"]')) onClose()
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [onClose])

  const p = goalProgress(goal, children)
  const count = progressCount(goal, children)
  const left = daysLeft(goal, today)
  const overdue = isOverdue(goal, today)
  const parent = goal.parentId ? byId.get(goal.parentId) : undefined
  const kids = sortGoals(children.get(goal.id) ?? [])
  const hasKids = countedChildren(goal.id, children).length > 0
  const meta = HORIZON_META[goal.horizon]
  const active = goal.status === 'active'
  const cap = isCap(goal)
  const monthly = isMonthlyMoney(goal)
  const linkMeta =
    goal.link && isKnownSource(goal.link.source) ? SOURCE_META[goal.link.source] : null
  const ringValue = cap && active ? capUsage(goal) : p
  const ringColor = cap && active ? CAP_TONE_TOKEN[capTone(goal)] : meta.token

  const complete = async () => {
    await setStatus(goal, 'completed')
    fireConfetti()
    toast.show('Obiettivo completato! 🎉', { kind: 'success' })
  }

  const remove = async () => {
    setConfirmDelete(false)
    const unlinked = await deleteGoal(goal)
    onClose()
    toast.show('Obiettivo eliminato', {
      action: { label: 'Annulla', onClick: () => restoreGoal(goal, unlinked) },
    })
  }

  const menu: MenuItem[] = [
    { label: 'Modifica', icon: <Pencil className="size-4" />, onSelect: () => onEdit(goal) },
    ...(active
      ? [
          {
            label: 'Segna come completato',
            icon: <CheckCircle2 className="size-4" />,
            onSelect: complete,
          },
          {
            label: 'Abbandona',
            icon: <Archive className="size-4" />,
            onSelect: async () => {
              await setStatus(goal, 'abandoned')
              toast.show('Obiettivo spostato nell’archivio', {
                action: { label: 'Annulla', onClick: () => setStatus(goal, 'active') },
              })
            },
          },
        ]
      : [
          {
            label: 'Riattiva',
            icon: <RotateCcw className="size-4" />,
            onSelect: () => setStatus(goal, 'active'),
          },
        ]),
    {
      label: 'Elimina',
      icon: <Trash2 className="size-4" />,
      danger: true,
      onSelect: () => setConfirmDelete(true),
    },
  ]

  return (
    <aside
      aria-label={`Dettaglio: ${goal.title}`}
      className={cn(
        'fixed inset-0 z-40 animate-fade-in overflow-y-auto bg-bg px-4 pt-4 pb-28',
        'md:inset-y-4 md:right-4 md:left-auto md:w-[440px] md:animate-pop-in md:rounded-card md:px-6 md:pb-8 md:shadow-2xl md:ring-1 md:ring-border',
      )}
    >
      <div className="mb-4 flex items-center gap-2">
        <IconButton label="Chiudi dettaglio" variant="ghost" size="sm" onClick={onClose}>
          <ArrowLeft className="size-5 md:hidden" />
          <X className="hidden size-5 md:block" />
        </IconButton>
        <div className="flex flex-1 flex-wrap items-center gap-1.5">
          <Badge token={meta.token}>
            {meta.short} · priorità {meta.priority.toLowerCase()}
          </Badge>
          <Badge token={AREA_META[goal.area].token}>{AREA_META[goal.area].label}</Badge>
        </div>
        <Menu items={menu} />
      </div>

      {parent && (
        <button
          type="button"
          onClick={() => onSelect(parent.id)}
          className="mb-2 flex max-w-full items-center gap-1 text-sm text-muted hover:text-text"
        >
          <span className="truncate">
            {HORIZON_META[parent.horizon].short}: {parent.title}
          </span>
          <ChevronRight className="size-4 shrink-0" />
        </button>
      )}
      <h2 className="text-2xl leading-tight font-semibold tracking-tight md:text-3xl">
        {goal.title}
      </h2>
      {goal.why && <p className="mt-2 text-sm whitespace-pre-line text-muted">{goal.why}</p>}

      {/* Card scura di accento (decisione 3) */}
      <Card variant="strong" className="mt-5 flex items-center gap-5">
        <ProgressRing
          value={ringValue}
          size={92}
          stroke={9}
          color={ringColor}
          track="on-strong"
          className="[&_circle:first-child]:opacity-15"
          label={`${cap && active ? 'Tetto usato' : 'Progresso'} ${Math.round(ringValue * 100)}%`}
        >
          <span className="text-xl font-bold tabular-nums">{Math.round(ringValue * 100)}%</span>
        </ProgressRing>
        <div className="min-w-0 flex-1 space-y-1.5">
          <div className="text-3xl leading-none font-bold tabular-nums">
            {count ? `${count.done}/${count.total}` : progressText(goal, p)}
          </div>
          <div className="text-sm text-on-strong/60">
            {hasKids
              ? 'sotto-obiettivi completati'
              : count
                ? 'step completati'
                : cap
                  ? 'spesi questo mese / tetto'
                  : monthly
                    ? 'entrate di questo mese / target'
                    : goal.progressType === 'numeric'
                      ? 'valore attuale / target'
                      : goal.progressType === 'linked'
                        ? linkMeta?.usesStart && goal.startValue != null
                          ? `attuale / target · partenza ${withUnit(goal.startValue, goal.unit)}`
                          : 'valore attuale / target'
                        : 'progresso'}
          </div>
          {goal.status === 'completed' && goal.completedAt ? (
            <div className="text-sm font-medium text-success">
              Completato il {formatDate(goal.completedAt.slice(0, 10))}
            </div>
          ) : goal.status === 'abandoned' ? (
            <div className="text-sm text-on-strong/60">Abbandonato</div>
          ) : monthly ? (
            <div className="text-sm text-on-strong/80">Si rinnova ogni mese</div>
          ) : goal.dueDate ? (
            <div
              className={cn(
                'flex items-center gap-1.5 text-sm',
                overdue ? 'text-danger' : 'text-on-strong/80',
              )}
            >
              <Timer className="size-4" aria-hidden />
              {daysLeftLabel(left!)} · {formatDate(goal.dueDate)}
            </div>
          ) : (
            <div className="text-sm text-on-strong/60">Nessuna scadenza</div>
          )}
        </div>
      </Card>

      {linkMeta && goal.link && !hasKids && (
        <p className="mt-3 flex items-center gap-1.5 text-sm text-muted">
          <Link2 className="size-4 shrink-0" aria-hidden />
          {linkMeta.describe(goal.link)}
          {goal.progressType === 'linked' && goal.currentValue == null && ' · ancora nessun dato'}
        </p>
      )}

      {active && cap && capTone(goal) !== 'ok' && (
        <div
          role="alert"
          className={cn(
            'mt-4 flex items-start gap-3 rounded-card p-4 text-sm',
            capExceeded(goal) || capTone(goal) === 'over' ? 'bg-danger/12' : 'bg-warning/12',
          )}
        >
          <AlertTriangle
            className={cn(
              'mt-0.5 size-5 shrink-0',
              capTone(goal) === 'over' ? 'text-danger' : 'text-warning',
            )}
          />
          <span>
            {capExceeded(goal) ? (
              <>
                <b>Tetto superato</b> di{' '}
                {withUnit((goal.currentValue ?? 0) - goal.targetValue!, '€')}.
              </>
            ) : capTone(goal) === 'over' ? (
              <>
                <b>Tetto raggiunto</b>: ogni altra spesa lo supera.
              </>
            ) : (
              <>
                Hai usato l’<b>{Math.round(capUsage(goal) * 100)}%</b> del tetto: restano{' '}
                {withUnit(goal.targetValue! - (goal.currentValue ?? 0), '€')}.
              </>
            )}
          </span>
        </div>
      )}

      {active && monthly && !cap && p >= 1 && (
        <div className="mt-4 rounded-card bg-success/12 p-4 text-sm font-medium">
          Obiettivo di questo mese raggiunto! 🎉 Il mese prossimo si riparte da zero.
        </div>
      )}

      {active && !monthly && p >= 1 && (
        <div className="mt-4 flex flex-wrap items-center gap-3 rounded-card bg-success/12 p-4">
          <p className="flex-1 text-sm font-medium">
            Hai raggiunto il 100%: vuoi segnarlo come completato?
          </p>
          <Button size="sm" icon={<Check className="size-4" />} onClick={complete}>
            Completa
          </Button>
        </div>
      )}

      {goal.progressType === 'numeric' && goal.targetValue != null && active && !hasKids && (
        <NumericUpdate goal={goal} />
      )}

      {goal.progressType === 'checklist' && (goal.steps.length > 0 || !hasKids) && (
        <Steps goal={goal} editable={active} muted={hasKids} />
      )}

      {monthly && <MonthlyHistory goal={goal} />}

      {(kids.length > 0 || (goal.horizon !== 'short' && active)) && (
        <section className="mt-6">
          <div className="mb-2 flex items-center justify-between">
            <h3 className="font-semibold">Sotto-obiettivi</h3>
            {goal.horizon !== 'short' && active && (
              <Button
                size="sm"
                variant="secondary"
                icon={<Plus className="size-4" />}
                onClick={() => onAddChild(goal)}
              >
                Aggiungi
              </Button>
            )}
          </div>
          {kids.length === 0 ? (
            <p className="text-sm text-muted">
              Collega obiettivi a {goal.horizon === 'long' ? 'medio o breve' : 'breve'} termine: il
              progresso diventa la media dei sotto-obiettivi.
            </p>
          ) : (
            <ul className="grid gap-2">
              {kids.map((k) => {
                const kp = goalProgress(k, children)
                return (
                  <li key={k.id}>
                    <button
                      type="button"
                      onClick={() => onSelect(k.id)}
                      className={cn(
                        'w-full rounded-2xl bg-surface p-3 text-left shadow-soft',
                        k.status === 'abandoned' && 'opacity-50',
                      )}
                    >
                      <div className="flex items-center gap-2">
                        <Badge token={HORIZON_META[k.horizon].token}>
                          {HORIZON_META[k.horizon].short}
                        </Badge>
                        <span
                          className={cn(
                            'flex-1 truncate text-sm font-medium',
                            k.status === 'completed' && 'line-through opacity-60',
                          )}
                        >
                          {k.title}
                        </span>
                        <span className="text-sm font-semibold tabular-nums">
                          {Math.round(kp * 100)}%
                        </span>
                        <ChevronRight className="size-4 text-muted" />
                      </div>
                      <ProgressBar
                        value={kp}
                        color={HORIZON_META[k.horizon].token}
                        height="sm"
                        className="mt-2"
                      />
                    </button>
                  </li>
                )
              })}
            </ul>
          )}
        </section>
      )}

      <ConfirmDialog
        open={confirmDelete}
        title="Eliminare l’obiettivo?"
        message={
          kids.length
            ? `I ${kids.length} sotto-obiettivi non verranno eliminati: resteranno senza obiettivo padre.`
            : 'Potrai annullare subito dopo.'
        }
        confirmLabel="Elimina"
        danger
        onConfirm={remove}
        onCancel={() => setConfirmDelete(false)}
      />
    </aside>
  )
}

function NumericUpdate({ goal }: { goal: Goal }) {
  const toast = useToast()
  const [value, setValue] = useState('')
  const save = async (e: React.FormEvent) => {
    e.preventDefault()
    const n = parseDecimal(value)
    if (n == null) return
    await setCurrentValue(goal, n)
    setValue('')
    toast.show(`Valore aggiornato: ${withUnit(n, goal.unit)}`, { kind: 'success' })
  }
  return (
    <form onSubmit={save} className="mt-5 flex items-end gap-2">
      <label className="flex flex-1 flex-col gap-1.5">
        <span className="text-sm font-medium text-muted">
          Aggiorna valore (partenza {formatNumber(goal.startValue ?? 0, 2)}, target{' '}
          {withUnit(goal.targetValue!, goal.unit)})
        </span>
        <input
          inputMode="decimal"
          value={value}
          placeholder={formatNumber(goal.currentValue ?? 0, 2)}
          onChange={(e) => setValue(e.target.value)}
          className="min-h-11 rounded-2xl border border-border bg-surface px-4 outline-none focus:border-accent"
        />
      </label>
      <Button type="submit" disabled={parseDecimal(value) == null}>
        Aggiorna
      </Button>
    </form>
  )
}

function Steps({ goal, editable, muted }: { goal: Goal; editable: boolean; muted: boolean }) {
  const [text, setText] = useState('')
  if (!goal.steps.length && !editable) return null
  const add = async (e: React.FormEvent) => {
    e.preventDefault()
    const t = text.trim()
    if (!t) return
    await setSteps(goal, [...goal.steps, newStep(t)])
    setText('')
  }
  return (
    <section className="mt-6">
      <h3 className="mb-1 font-semibold">Step</h3>
      {muted && goal.steps.length > 0 && (
        <p className="mb-2 text-xs text-muted">
          Con i sotto-obiettivi, il progresso è la media dei sotto-obiettivi.
        </p>
      )}
      <ul className="grid gap-1">
        {goal.steps.map((s) => (
          <li key={s.id} className="group flex items-center gap-1">
            <label className="flex min-h-11 flex-1 cursor-pointer items-center gap-3 rounded-2xl px-2 hover:bg-surface-muted">
              <input
                type="checkbox"
                checked={s.done}
                disabled={!editable}
                onChange={() => toggleStep(goal, s.id)}
                className="peer sr-only"
              />
              <span
                className={cn(
                  'flex size-6 shrink-0 items-center justify-center rounded-full border-2 transition peer-focus-visible:ring-2 peer-focus-visible:ring-accent',
                  s.done ? 'border-success bg-success text-white' : 'border-border',
                )}
                aria-hidden
              >
                {s.done && <Check className="size-4" />}
              </span>
              <span className={cn('text-sm', s.done && 'text-muted line-through')}>{s.title}</span>
            </label>
            {editable && (
              <IconButton
                label={`Rimuovi "${s.title}"`}
                size="sm"
                variant="ghost"
                className="opacity-60 hover:opacity-100"
                onClick={() =>
                  setSteps(
                    goal,
                    goal.steps.filter((x) => x.id !== s.id),
                  )
                }
              >
                <X className="size-4" />
              </IconButton>
            )}
          </li>
        ))}
      </ul>
      {editable && (
        <form onSubmit={add} className="mt-2 flex gap-2">
          <input
            aria-label="Nuovo step"
            placeholder="Aggiungi uno step…"
            value={text}
            onChange={(e) => setText(e.target.value)}
            className="min-h-11 flex-1 rounded-2xl border border-dashed border-border bg-transparent px-4 text-sm outline-none focus:border-accent"
          />
          <IconButton label="Aggiungi step" type="submit" size="md">
            <Plus className="size-4" />
          </IconButton>
        </form>
      )}
    </section>
  )
}

function MonthlyHistory({ goal }: { goal: Goal }) {
  const periods = useGoalPeriods(goal.id)
  const cap = isCap(goal)
  const hits = periods.filter((p) => p.achieved).length
  return (
    <section className="mt-6">
      <div className="mb-2 flex items-baseline justify-between gap-3">
        <h3 className="font-semibold">Storico mesi</h3>
        {periods.length > 0 && (
          <span className="text-sm text-muted tabular-nums">
            {hits}/{periods.length} {cap ? 'rispettati' : 'raggiunti'}
          </span>
        )}
      </div>
      {periods.length === 0 ? (
        <p className="text-sm text-muted">
          Alla fine di ogni mese qui trovi se l’obiettivo è stato {cap ? 'rispettato' : 'raggiunto'}
          .
        </p>
      ) : (
        <ul className="grid gap-1.5">
          {periods.map((p) => (
            <li
              key={p.id}
              className="flex items-center gap-3 rounded-2xl bg-surface px-3 py-2.5 text-sm shadow-soft"
            >
              <span
                className={cn(
                  'flex size-6 shrink-0 items-center justify-center rounded-full text-white',
                  p.achieved ? 'bg-success' : 'bg-danger',
                )}
                aria-label={p.achieved ? 'Raggiunto' : 'Mancato'}
              >
                {p.achieved ? <Check className="size-4" /> : <X className="size-4" />}
              </span>
              <span className="flex-1 font-medium first-letter:uppercase">
                {formatMonth(p.period)}
              </span>
              <span className="text-muted tabular-nums">
                {formatNumber(Math.round(p.value), 0)} / {withUnit(p.target, '€')}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
