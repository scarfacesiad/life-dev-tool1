import { useEffect, useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  CalendarDays,
  Check,
  ChevronRight,
  CircleUserRound,
  Dumbbell,
  Flame,
  ListTodo,
  MessageCircleHeart,
  Moon,
  Plus,
  Scale,
  Target,
  Timer,
  Wallet,
  Zap,
} from 'lucide-react'
import { Badge, Button, Card, IconButton, ProgressBar, ProgressRing } from '@/components/ui'
import { useSetting } from '@/db/settings'
import type { DayKey } from '@/db/types'
import { cn } from '@/lib/cn'
import {
  addDaysKey,
  formatMinutes,
  formatTime,
  monthOfDay,
  parseDay,
  toDayKey,
  WEEKDAY_LETTER,
  weekdayOf,
} from '@/lib/dates'
import { formatEuro } from '@/lib/money'
import { formatNumber } from '@/lib/numbers'
import { useNow } from '@/lib/useNow'
import { tokenVar, type Token } from '@/theme/tokens'
import { useQuickAdd } from '@/app/QuickAdd'
import { useAddictions, useDayTotals } from '@/features/personale/dipendenze/api'
import { ensureRecurringForDay, toggleTodo, useTodos } from '@/features/personale/todo/api'
import { totals, useMonthTransactions } from '@/features/money/api'
import { useSleepEntries } from '@/features/sonno/api'
import {
  durationMin,
  QUALITY_LABELS,
  bedClock,
  wakeClock,
  formatDelta,
} from '@/features/sonno/stats'
import { activeLinked, useGoals } from '@/features/obiettivi/api'
import {
  childrenMap,
  daysLeft,
  daysLeftLabel,
  goalProgress,
  isOverdue,
  AREA_META,
} from '@/features/obiettivi/stats'
import { CAP_TONE_TOKEN, capTone, capUsage } from '@/features/obiettivi/linked'
import { useCheckin, useCheckinQuestions, useCheckins } from '@/features/checkin/api'
import { useCalendarCategories, useEventsInRange } from '@/features/calendario/api'
import { calendarToday, occurrencesInRange } from '@/features/calendario/layout'
import { eventColor } from '@/features/calendario/colors'
import { useActivePlan, usePlanDays, useSessions } from '@/features/fitness/scheda/api'
import { isFinished, workoutDayFor } from '@/features/fitness/scheda/stats'
import { useRuns } from '@/features/fitness/corsa/api'
import { formatKm, periodOf, periodStats } from '@/features/fitness/corsa/stats'
import { useDayLogs, useNutritionPlan } from '@/features/fitness/alimentazione/api'
import { sumMacros } from '@/features/fitness/alimentazione/stats'
import { kcalTone } from '@/features/fitness/alimentazione/calc'
import { TONE_TOKEN } from '@/features/fitness/alimentazione/format'
import { useWeights } from '@/features/fitness/peso/api'
import { dailyWeights, formatKg, round2 } from '@/features/fitness/peso/stats'
import { AddictionRow } from './AddictionRow'
import {
  moodAverage,
  moodQuestion,
  moodWeek,
  todayAgenda,
  todoHeadline,
  urgentGoals,
} from './stats'

// ---------- Struttura comune ----------

/** Intestazione delle card della Home: icona di sezione, titolo e "apri la sezione". */
function HomeCardHeader({
  icon,
  token,
  title,
  subtitle,
  to,
  onDark,
}: {
  icon: React.ReactNode
  token: Token
  title: string
  subtitle?: React.ReactNode
  to: string
  onDark?: boolean
}) {
  const navigate = useNavigate()
  return (
    <div className="mb-4 flex items-center gap-3">
      <span
        className="flex size-10 shrink-0 items-center justify-center rounded-full"
        style={{
          color: tokenVar(token),
          background: `color-mix(in srgb, ${tokenVar(token)} ${onDark ? 22 : 14}%, transparent)`,
        }}
        aria-hidden
      >
        {icon}
      </span>
      <div className="min-w-0 flex-1">
        <h2 className="truncate text-base leading-tight font-semibold">{title}</h2>
        {subtitle && <p className="mt-0.5 truncate text-sm opacity-70">{subtitle}</p>}
      </div>
      <IconButton
        label={`Apri ${title}`}
        size="sm"
        variant={onDark ? 'strong' : 'ghost'}
        className={onDark ? 'bg-white/10' : undefined}
        onClick={() => navigate(to)}
      >
        <ChevronRight className="size-5" />
      </IconButton>
    </div>
  )
}

/** Riquadro "incassato" cliccabile dentro una card (stile Screen 2). */
function Tile({
  onClick,
  label,
  className,
  children,
}: {
  onClick: () => void
  label: string
  className?: string
  children: React.ReactNode
}) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      className={cn(
        'flex min-h-28 min-w-0 flex-col rounded-3xl bg-surface-muted p-3.5 text-left transition active:scale-[0.98]',
        className,
      )}
    >
      {children}
    </button>
  )
}

const TileLabel = ({ icon, children }: { icon: React.ReactNode; children: React.ReactNode }) => (
  <span className="flex items-center gap-1.5 text-xs font-medium text-muted">
    {icon}
    {children}
  </span>
)

// ---------- To-do ----------

/** Card grande delle to-do (stile "You're 45% to your daily goal"). */
export function TodoCard({ today }: { today: DayKey }) {
  const todos = useTodos(today)
  const quick = useQuickAdd()
  const navigate = useNavigate()
  useEffect(() => {
    void ensureRecurringForDay(today)
  }, [today])

  const counted = todos.filter((t) => t.status !== 'moved')
  const done = counted.filter((t) => t.status === 'done').length
  const total = counted.length
  const pct = total ? done / total : 0
  const open = counted.filter((t) => t.status === 'open')
  const shown = open.slice(0, 5)

  // trattino non separabile: "to-do" non va a capo a metà
  const title = todoHeadline(done, total).replace(/to-do/g, 'to\u2011do')

  return (
    <Card className="bg-surface-muted shadow-none">
      <div className="flex items-start gap-4">
        <button
          type="button"
          onClick={() => navigate('/personale?tab=todo')}
          className="min-w-0 flex-1 text-left"
        >
          <span className="mb-1 flex items-center gap-1.5 text-sm font-medium text-muted">
            <ListTodo className="size-4" aria-hidden /> To-do di oggi
          </span>
          <span className="block text-xl leading-snug font-semibold md:text-2xl">{title}</span>
        </button>
        <IconButton
          label="Aggiungi una to-do"
          variant="primary"
          size="lg"
          onClick={() => quick.open('todo')}
        >
          <Zap className="size-6 fill-current" />
        </IconButton>
      </div>

      <div className="mt-5 flex items-center gap-3 rounded-full bg-surface p-1.5 shadow-soft">
        <div className="h-7 flex-1 overflow-hidden rounded-full bg-surface-muted">
          <div
            role="progressbar"
            aria-label="To-do completate"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(pct * 100)}
            className="h-full rounded-full bg-accent transition-[width] duration-500"
            style={{ width: `${pct * 100}%`, minWidth: pct > 0 ? '1.75rem' : 0 }}
          />
        </div>
        <span className="pr-3 text-sm font-semibold tabular-nums">
          {done}
          <span className="text-muted">/{total}</span>
        </span>
      </div>

      {shown.length > 0 && (
        <ul className="mt-4 grid grid-cols-1 gap-1">
          {shown.map((t) => (
            <li key={t.id}>
              <button
                type="button"
                aria-label={`Segna come fatta: ${t.title}`}
                onClick={() => {
                  void toggleTodo(t)
                  navigator.vibrate?.(10)
                }}
                className="flex min-h-11 w-full items-center gap-3 rounded-2xl px-2 text-left transition hover:bg-surface/60 active:scale-[0.99]"
              >
                <span
                  className="flex size-6 shrink-0 items-center justify-center rounded-full border-2 border-border bg-surface"
                  aria-hidden
                >
                  <Check className="size-3.5 opacity-0" />
                </span>
                <span className="min-w-0 flex-1 truncate text-sm font-medium">{t.title}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {open.length > shown.length && (
        <button
          type="button"
          className="mt-1 min-h-11 px-2 text-sm font-semibold text-accent"
          onClick={() => navigate('/personale?tab=todo')}
        >
          +{open.length - shown.length} altre
        </button>
      )}
      {!total && (
        <p className="mt-3 text-sm text-muted">
          Aggiungi le cose da fare oggi con il fulmine, o la sera prima per domani.
        </p>
      )}
    </Card>
  )
}

// ---------- Dipendenze ----------

export function AddictionsCard({ today }: { today: DayKey }) {
  const addictions = useAddictions()
  const totals = useDayTotals(today)
  const navigate = useNavigate()
  return (
    <Card>
      <HomeCardHeader
        icon={<CircleUserRound className="size-5" />}
        token="personale"
        title="Dipendenze"
        subtitle="Oggi"
        to="/personale"
      />
      {addictions.length ? (
        <div className="grid grid-cols-1 gap-2">
          {addictions.map((a) => (
            <AddictionRow key={a.id} addiction={a} total={totals[a.id] ?? 0} day={today} />
          ))}
        </div>
      ) : (
        <EmptyLine
          text="Nessuna dipendenza da tenere sotto controllo."
          action="Aggiungine una"
          onAction={() => navigate('/personale')}
        />
      )}
    </Card>
  )
}

function EmptyLine({
  text,
  action,
  onAction,
  onDark,
}: {
  text: string
  action?: string
  onAction?: () => void
  onDark?: boolean
}) {
  return (
    <div className={cn('rounded-3xl p-4 text-sm', onDark ? 'bg-white/10' : 'bg-surface-muted')}>
      <p className="opacity-75">{text}</p>
      {action && onAction && (
        <Button
          size="sm"
          variant={onDark ? 'light' : 'primary'}
          className="mt-3"
          icon={<Plus className="size-4" />}
          onClick={onAction}
        >
          {action}
        </Button>
      )}
    </div>
  )
}

// ---------- Fitness ----------

export function FitnessCard({ today }: { today: DayKey }) {
  const navigate = useNavigate()
  const quick = useQuickAdd()
  const plan = useActivePlan()
  const days = usePlanDays(plan?.id)
  const sessions = useSessions()
  const runs = useRuns()
  const nutrition = useNutritionPlan(today)
  const logs = useDayLogs(today)
  const weights = useWeights()

  // allenamento
  const inProgress = [...sessions].reverse().find((s) => !isFinished(s))
  const doneToday = sessions.filter((s) => s.day === today && isFinished(s))
  const planned = workoutDayFor(days, weekdayOf(today))
  let workout: { status: string; title: string; tone?: Token }
  if (inProgress) workout = { status: 'In corso', title: inProgress.name, tone: 'accent' }
  else if (doneToday.length)
    workout = { status: 'Fatto ✓', title: doneToday[doneToday.length - 1].name, tone: 'success' }
  else if (!plan || !days.length) workout = { status: 'Nessuna scheda', title: 'Crea la scheda' }
  else if (planned) workout = { status: 'Da fare', title: planned.name, tone: 'warning' }
  else workout = { status: 'Oggi', title: 'Riposo' }

  // corsa
  const week = periodStats(runs ?? [], periodOf('week', today))

  // calorie
  const eaten = sumMacros(logs ?? []).kcal
  const target = nutrition.plan?.target ?? null
  const tone = kcalTone(eaten, target)

  // peso
  const daily = dailyWeights(weights ?? [])
  const last = daily[daily.length - 1]
  const goalKg = nutrition.settings.goalWeightKg
  const missing = last && goalKg != null ? round2(last.kg - goalKg) : null

  return (
    <Card>
      <HomeCardHeader
        icon={<Dumbbell className="size-5" />}
        token="fitness"
        title="Fitness"
        subtitle="Oggi e questa settimana"
        to="/fitness"
      />
      <div className="grid grid-cols-2 gap-2.5">
        <Tile
          label={`Allenamento: ${workout.status} ${workout.title}`}
          onClick={() => navigate(inProgress ? `/fitness?sessione=${inProgress.id}` : '/fitness')}
        >
          <TileLabel icon={<Dumbbell className="size-3.5" />}>Allenamento</TileLabel>
          <span className="mt-auto pt-2">
            <span
              className="block text-xs font-semibold"
              style={workout.tone ? { color: tokenVar(workout.tone) } : undefined}
            >
              {workout.status}
            </span>
            <span className="block truncate text-base leading-tight font-bold">
              {workout.title}
            </span>
          </span>
        </Tile>

        <Tile
          label={`Corsa: ${formatKm(week.km)} questa settimana`}
          onClick={() => navigate('/fitness?tab=corsa')}
        >
          <TileLabel icon={<Timer className="size-3.5" />}>Corsa · settimana</TileLabel>
          <span className="mt-auto pt-2">
            <span className="block text-2xl leading-none font-bold tracking-tight tabular-nums">
              {formatNumber(week.km, 1)}
              <span className="ml-0.5 text-sm font-semibold">km</span>
            </span>
            <span className="mt-1 block text-xs text-muted">
              {week.count === 0
                ? 'nessuna corsa'
                : week.count === 1
                  ? '1 corsa'
                  : `${week.count} corse`}
            </span>
          </span>
        </Tile>

        <Tile
          label={target ? `Calorie: ${eaten} su ${target}` : 'Calorie: imposta il profilo'}
          onClick={() => navigate('/fitness?tab=alimentazione')}
        >
          <TileLabel icon={<Flame className="size-3.5" />}>Calorie</TileLabel>
          <span className="mt-auto flex items-center gap-2.5 pt-2">
            <ProgressRing
              value={target ? eaten / target : 0}
              size={44}
              stroke={6}
              color={TONE_TOKEN[tone]}
              track="surface"
            />
            <span className="min-w-0">
              <span className="block text-base leading-tight font-bold tabular-nums">
                {formatNumber(eaten, 0)}
              </span>
              <span className="block truncate text-xs text-muted">
                {target ? `/ ${formatNumber(target, 0)} kcal` : 'kcal · senza target'}
              </span>
            </span>
          </span>
        </Tile>

        <Tile
          label={last ? `Peso: ${formatKg(last.kg)}` : 'Peso: aggiungi una pesata'}
          onClick={() => (last ? navigate('/fitness?tab=peso') : quick.open('peso'))}
        >
          <TileLabel icon={<Scale className="size-3.5" />}>Peso</TileLabel>
          <span className="mt-auto pt-2">
            {last ? (
              <>
                <span className="block text-2xl leading-none font-bold tracking-tight tabular-nums">
                  {formatNumber(last.kg, 1)}
                  <span className="ml-0.5 text-sm font-semibold">kg</span>
                </span>
                <span className="mt-1 block truncate text-xs text-muted">
                  {missing == null
                    ? 'nessun obiettivo'
                    : missing <= 0
                      ? 'obiettivo raggiunto 🎯'
                      : `${formatKg(missing)} all’obiettivo`}
                </span>
              </>
            ) : (
              <span className="block text-sm font-semibold text-accent">+ Aggiungi peso</span>
            )}
          </span>
        </Tile>
      </div>
    </Card>
  )
}

// ---------- Sonno ----------

export function SleepCard({ today }: { today: DayKey }) {
  const quick = useQuickAdd()
  const entries = useSleepEntries(addDaysKey(today, -6), today)
  const { targetHours } = useSetting('sleep')
  const night = entries.find((e) => e.day === today)
  const byDay = new Map(entries.map((e) => [e.day, durationMin(e)]))
  const days = Array.from({ length: 7 }, (_, i) => addDaysKey(today, i - 6))
  const max = Math.max(targetHours * 60 * 1.15, ...byDay.values())

  return (
    <Card variant="strong">
      <HomeCardHeader
        icon={<Moon className="size-5" />}
        token="sonno"
        title="Sonno"
        subtitle="Stanotte"
        to="/sonno"
        onDark
      />
      {night ? (
        <div className="flex items-end justify-between gap-4">
          <div className="min-w-0">
            <div className="text-4xl leading-none font-bold tracking-tight tabular-nums">
              {formatMinutes(durationMin(night))}
            </div>
            <div className="mt-2 text-sm opacity-80 tabular-nums">
              {bedClock(night)} → {wakeClock(night)}
            </div>
            <div className="mt-1 text-xs opacity-60">
              {formatDelta(durationMin(night) - targetHours * 60)} rispetto a{' '}
              {formatNumber(targetHours, 1)}h
              {night.quality ? ` · ${QUALITY_LABELS[night.quality]}` : ''}
            </div>
          </div>
          <div
            className="flex h-16 shrink-0 items-end gap-1"
            aria-label="Ore dormite negli ultimi 7 giorni"
            role="img"
          >
            {days.map((d) => {
              const m = byDay.get(d)
              return (
                <span
                  key={d}
                  className="flex h-full w-2.5 items-end rounded-full bg-white/10"
                  title={m ? formatMinutes(m) : 'nessun dato'}
                >
                  {m != null && (
                    <span
                      className="w-full rounded-full"
                      style={{
                        height: `${Math.max(8, (m / max) * 100)}%`,
                        background:
                          m >= targetHours * 60
                            ? tokenVar('sonno')
                            : 'color-mix(in srgb, var(--ul-sonno) 45%, white)',
                      }}
                    />
                  )}
                </span>
              )
            })}
          </div>
        </div>
      ) : (
        <EmptyLine
          onDark
          text="Non hai ancora registrato la notte."
          action="Registra la notte"
          onAction={() => quick.open('sonno')}
        />
      )}
    </Card>
  )
}

// ---------- Money ----------

export function MoneyCard({ today }: { today: DayKey }) {
  const navigate = useNavigate()
  const month = monthOfDay(today)
  const list = useMonthTransactions(month)
  const goals = useGoals()
  const t = totals(list)
  const cap = activeLinked(goals, 'money.expense.cap.month')
  const capToneValue = cap ? capTone(cap) : 'ok'

  return (
    <Card>
      <HomeCardHeader
        icon={<Wallet className="size-5" />}
        token="money"
        title="Money"
        subtitle="Saldo del mese"
        to="/money"
      />
      <div
        className={cn(
          'text-4xl leading-none font-bold tracking-tight tabular-nums',
          t.balance < 0 && 'text-danger',
        )}
      >
        {formatEuro(t.balance)}
      </div>
      <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm">
        <span>
          <span className="text-muted">Entrate </span>
          <span className="font-semibold text-success tabular-nums">{formatEuro(t.income)}</span>
        </span>
        <span>
          <span className="text-muted">Uscite </span>
          <span className="font-semibold tabular-nums">{formatEuro(t.expense)}</span>
        </span>
      </div>

      <div className="mt-4 rounded-3xl bg-surface-muted p-3.5">
        {cap ? (
          <>
            <div className="mb-2 flex items-baseline justify-between gap-2 text-sm">
              <span className="font-medium">Tetto di spesa</span>
              <span
                className="font-semibold tabular-nums"
                style={{
                  color: capToneValue === 'ok' ? undefined : tokenVar(CAP_TONE_TOKEN[capToneValue]),
                }}
              >
                {Math.round(capUsage(cap) * 100)}%
              </span>
            </div>
            <ProgressBar
              value={capUsage(cap)}
              color={CAP_TONE_TOKEN[capToneValue]}
              label="Tetto di spesa usato"
            />
            <div className="mt-1.5 text-xs text-muted tabular-nums">
              {formatEuro(Math.round((cap.currentValue ?? 0) * 100))} di{' '}
              {formatEuro(Math.round((cap.targetValue ?? 0) * 100))}
            </div>
          </>
        ) : (
          <button
            type="button"
            className="flex min-h-11 w-full items-center justify-between gap-2 text-left text-sm"
            onClick={() => navigate('/money')}
          >
            <span className="text-muted">Nessun tetto di spesa per questo mese</span>
            <span className="font-semibold text-accent">Imposta</span>
          </button>
        )}
      </div>
    </Card>
  )
}

// ---------- Obiettivi ----------

export function GoalsCard({ today }: { today: DayKey }) {
  const navigate = useNavigate()
  const goals = useGoals()
  const children = useMemo(() => childrenMap(goals), [goals])
  const list = urgentGoals(goals)

  return (
    <Card>
      <HomeCardHeader
        icon={<Target className="size-5" />}
        token="obiettivi"
        title="Obiettivi"
        subtitle="A breve termine, i più urgenti"
        to="/obiettivi"
      />
      {list.length ? (
        <ul className="grid grid-cols-1 gap-2">
          {list.map((g) => {
            const p = goalProgress(g, children)
            const left = daysLeft(g, today)
            const overdue = isOverdue(g, today)
            return (
              <li key={g.id}>
                <button
                  type="button"
                  onClick={() => navigate(`/obiettivi?id=${g.id}`)}
                  className="block w-full rounded-3xl bg-surface-muted p-3.5 text-left transition active:scale-[0.99]"
                >
                  <div className="flex items-center gap-2">
                    <span className="min-w-0 flex-1 truncate text-sm font-semibold">{g.title}</span>
                    {overdue ? (
                      <Badge token="danger">In ritardo</Badge>
                    ) : left != null ? (
                      <span className="shrink-0 text-xs font-medium text-muted">
                        {daysLeftLabel(left)}
                      </span>
                    ) : (
                      <Badge token={AREA_META[g.area].token}>{AREA_META[g.area].label}</Badge>
                    )}
                  </div>
                  <div className="mt-2 flex items-center gap-2.5">
                    <ProgressBar
                      value={p}
                      height="sm"
                      color="obiettivi"
                      label={`Progresso di ${g.title}`}
                    />
                    <span className="w-9 shrink-0 text-right text-xs font-semibold tabular-nums">
                      {Math.round(p * 100)}%
                    </span>
                  </div>
                </button>
              </li>
            )
          })}
        </ul>
      ) : (
        <EmptyLine
          text="Nessun obiettivo a breve termine attivo."
          action="Crea un obiettivo"
          onAction={() => navigate('/obiettivi')}
        />
      )}
    </Card>
  )
}

// ---------- Eventi ----------

const MAX_EVENTS = 5

export function EventsCard() {
  const navigate = useNavigate()
  const nowMs = useNow(60_000)
  const now = new Date(nowMs)
  const day = calendarToday(now)
  const from = parseDay(day)
  const to = parseDay(addDaysKey(day, 1))
  const fromIso = from.toISOString()
  const toIso = to.toISOString()
  const events = useEventsInRange(fromIso, toIso)
  const categories = useCalendarCategories()
  const catMap = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories])
  const agenda = todayAgenda(occurrencesInRange(events, fromIso, toIso), day, now)
  const upcoming = agenda.timed.filter((t) => t.state !== 'past')
  const past = agenda.timed.length - upcoming.length
  const shown = upcoming.slice(0, MAX_EVENTS)
  const total = agenda.allDay.length + agenda.timed.length
  const open = () => navigate(`/calendario?v=day&d=${day}`)

  return (
    <Card>
      <HomeCardHeader
        icon={<CalendarDays className="size-5" />}
        token="calendario"
        title="Eventi di oggi"
        subtitle={
          total
            ? `${total} ${total === 1 ? 'evento' : 'eventi'} in calendario`
            : 'Calendario libero'
        }
        to={`/calendario?v=day&d=${day}`}
      />
      {agenda.allDay.length > 0 && (
        <div className="mb-2 flex flex-wrap gap-1.5">
          {agenda.allDay.map((o) => (
            <span
              key={o.key}
              className="max-w-full truncate rounded-full px-3 py-1 text-xs font-semibold text-white"
              style={{ background: eventColor(o.event, catMap) }}
            >
              {o.event.title || '(senza titolo)'}
            </span>
          ))}
        </div>
      )}
      {shown.length > 0 ? (
        <ul className="grid grid-cols-1 gap-1">
          {shown.map(({ occ, state }) => (
            <li key={occ.key}>
              <button
                type="button"
                onClick={open}
                className={cn(
                  'flex min-h-12 w-full items-center gap-3 rounded-2xl px-2 py-1.5 text-left transition hover:bg-surface-muted',
                  state === 'now' && 'bg-surface-muted',
                )}
              >
                <span
                  className="h-9 w-1.5 shrink-0 rounded-full"
                  style={{ background: eventColor(occ.event, catMap) }}
                  aria-hidden
                />
                <span className="w-24 shrink-0 text-xs font-medium text-muted tabular-nums">
                  {toDayKey(occ.start) < day ? 'da ieri' : formatTime(occ.start)} –{' '}
                  {formatTime(occ.end)}
                </span>
                <span className="min-w-0 flex-1 truncate text-sm font-semibold">
                  {occ.event.title || '(senza titolo)'}
                </span>
                {state === 'now' && <Badge token="calendario">In corso</Badge>}
              </button>
            </li>
          ))}
        </ul>
      ) : (
        agenda.allDay.length === 0 && (
          <EmptyLine
            text={past ? 'Nessun altro evento per oggi.' : 'Nessun evento oggi.'}
            action="Apri il calendario"
            onAction={open}
          />
        )
      )}
      {(upcoming.length > shown.length || past > 0) && (
        <p className="mt-2 px-2 text-xs text-muted">
          {upcoming.length > shown.length && `+${upcoming.length - shown.length} più tardi`}
          {upcoming.length > shown.length && past > 0 && ' · '}
          {past > 0 && `${past} già ${past === 1 ? 'passato' : 'passati'}`}
        </p>
      )}
    </Card>
  )
}

// ---------- Check-in ----------

/** Stato del check-in + umore degli ultimi 7 giorni. `dueDay` = giorno da fare (oggi o ieri) o null. */
export function CheckinCard({ today, dueDay }: { today: DayKey; dueDay: DayKey | null }) {
  const navigate = useNavigate()
  const checkin = useCheckin(today)
  const questions = useCheckinQuestions()
  const checkins = useCheckins(addDaysKey(today, -6), today)
  const question = moodQuestion(questions)
  const week = moodWeek(checkins, question, today)
  const avg = moodAverage(week)
  const doneToday = !!checkin?.completedAt
  const started = !!checkin && !doneToday

  let status: string
  if (dueDay && dueDay !== today) status = 'Il check-in di ieri è ancora da fare'
  else if (doneToday) status = `Fatto alle ${formatTime(checkin!.completedAt!)}`
  else if (started) status = 'A metà: riprendi da dove eri'
  else status = 'Da fare stasera'

  return (
    <Card>
      <HomeCardHeader
        icon={<MessageCircleHeart className="size-5" />}
        token="checkin"
        title="Check-in"
        subtitle={status}
        to="/checkin"
      />
      <div className="rounded-3xl bg-surface-muted p-3.5">
        <div className="mb-2 flex items-baseline justify-between text-xs text-muted">
          <span>Umore · ultimi 7 giorni</span>
          {avg != null && (
            <span>
              media{' '}
              <span className="font-semibold text-text tabular-nums">{formatNumber(avg, 1)}</span>
              /10
            </span>
          )}
        </div>
        <div className="flex h-20 items-end gap-2" role="img" aria-label={moodLabel(week)}>
          {week.map((d) => (
            <div key={d.day} className="flex h-full flex-1 flex-col items-center gap-1">
              <div className="flex w-full flex-1 items-end justify-center">
                {d.score != null ? (
                  <span
                    className="w-full max-w-5 rounded-full"
                    style={{
                      height: `${Math.max(10, d.score * 10)}%`,
                      background: `color-mix(in srgb, ${tokenVar('checkin')} ${40 + d.score * 6}%, transparent)`,
                    }}
                  />
                ) : (
                  <span className="mb-0.5 size-1.5 rounded-full bg-border" />
                )}
              </div>
              <span
                className={cn(
                  'text-[11px] font-medium text-muted',
                  d.day === today && 'font-bold text-text',
                )}
              >
                {WEEKDAY_LETTER[weekdayOf(d.day)]}
              </span>
            </div>
          ))}
        </div>
      </div>
      <div className="mt-4 flex gap-2">
        {dueDay || !doneToday ? (
          <Button
            block
            icon={<MessageCircleHeart className="size-4" />}
            onClick={() => navigate(`/checkin?day=${dueDay ?? today}`)}
          >
            {started && !dueDay ? 'Riprendi il check-in' : 'Fai il check-in'}
          </Button>
        ) : (
          <Button block variant="secondary" onClick={() => navigate('/checkin')}>
            Vedi l’andamento
          </Button>
        )}
      </div>
    </Card>
  )
}

function moodLabel(week: ReturnType<typeof moodWeek>) {
  const parts = week
    .filter((d) => d.score != null)
    .map((d) => `${WEEKDAY_LETTER[weekdayOf(d.day)]} ${formatNumber(d.score!, 1)}`)
  return parts.length ? `Umore: ${parts.join(', ')}` : 'Nessun check-in negli ultimi 7 giorni'
}
