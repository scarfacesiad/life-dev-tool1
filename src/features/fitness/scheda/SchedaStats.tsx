import { useMemo, useState } from 'react'
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { CalendarCheck2, Dumbbell, Flame, History, TrendingUp, Trophy } from 'lucide-react'
import { Card, CardHeader, EmptyState, MonthNavigator, ProgressBar } from '@/components/ui'
import { axisProps, gridProps } from '@/components/charts/chartProps'
import { TooltipBox } from '@/components/charts/TooltipBox'
import type { DayKey, WorkoutSession } from '@/db/types'
import { cn } from '@/lib/cn'
import {
  formatDate,
  formatDayShort,
  formatTime,
  monthDaysKeys,
  monthOfDay,
  weekdayOf,
} from '@/lib/dates'
import { formatNumber } from '@/lib/numbers'
import { tokenVar } from '@/theme/tokens'
import {
  formatDuration,
  formatKg,
  isFinished,
  loadProgression,
  loggedExercises,
  personalRecord,
  sessionSummary,
  trainingDays,
  weekStreak,
  workoutsPerWeek,
} from './stats'

/** Allenamenti di questa settimana rispetto ai giorni previsti + ultime 8 settimane. */
export function WeekCard({
  sessions,
  today,
  planned,
}: {
  sessions: WorkoutSession[]
  today: DayKey
  planned: number
}) {
  const weeks = workoutsPerWeek(sessions, today, 8)
  const current = weeks[weeks.length - 1].count
  const streak = weekStreak(sessions, today)
  const data = weeks.map((w, i) => ({
    ...w,
    label: formatDayShort(w.week),
    current: i === weeks.length - 1,
  }))
  const top = Math.max(planned, 1, ...weeks.map((w) => w.count))
  return (
    <Card>
      <CardHeader
        title="Allenamenti"
        subtitle="Questa settimana"
        icon={<Dumbbell className="size-5 text-fitness" />}
      />
      <div className="mb-3 flex items-end gap-2">
        <span className="text-4xl leading-none font-bold tracking-tight tabular-nums">
          {current}
        </span>
        {planned > 0 && (
          <span className="pb-0.5 text-lg font-semibold text-muted">/ {planned}</span>
        )}
      </div>
      {planned > 0 && (
        <ProgressBar
          value={current / planned}
          color="fitness"
          label="Allenamenti della settimana"
          className="mb-4"
        />
      )}
      <div
        className="flex h-24 items-end gap-2"
        role="list"
        aria-label="Allenamenti nelle ultime 8 settimane"
      >
        {data.map((d) => (
          <div
            key={d.week}
            role="listitem"
            title={`Settimana del ${d.label}: ${d.count}`}
            aria-label={`Settimana del ${d.label}: ${d.count} allenamenti`}
            className="flex h-full flex-1 flex-col items-center justify-end gap-1"
          >
            <span className="text-[0.7rem] font-semibold tabular-nums">{d.count || ''}</span>
            <div className="flex w-full max-w-5 flex-1 items-end overflow-hidden rounded bg-surface-muted">
              <div
                className="w-full rounded transition-[height] duration-300"
                style={{
                  height: `${(d.count / top) * 100}%`,
                  background: d.current
                    ? tokenVar('fitness')
                    : `color-mix(in srgb, ${tokenVar('fitness')} 45%, ${tokenVar('surface')})`,
                }}
              />
            </div>
          </div>
        ))}
      </div>
      <p className="mt-2 flex items-center gap-1.5 text-sm text-muted">
        <Flame className="size-4 text-fitness" />
        {streak > 0
          ? `${streak} ${streak === 1 ? 'settimana' : 'settimane'} di fila con almeno un allenamento`
          : 'Ultime 8 settimane'}
      </p>
    </Card>
  )
}

/** Calendario del mese con i giorni di allenamento. */
export function MonthHeatmap({
  sessions,
  today,
  onOpen,
}: {
  sessions: WorkoutSession[]
  today: DayKey
  onOpen: (s: WorkoutSession) => void
}) {
  const current = monthOfDay(today)
  const [month, setMonth] = useState(current)
  const days = monthDaysKeys(month)
  const counts = trainingDays(sessions)
  const inMonth = days.reduce((t, d) => t + (counts.get(d) ?? 0), 0)
  const lead = weekdayOf(days[0]) - 1
  return (
    <Card>
      <CardHeader
        title="Mese"
        subtitle={`${inMonth} ${inMonth === 1 ? 'allenamento' : 'allenamenti'}`}
        icon={<CalendarCheck2 className="size-5 text-fitness" />}
      />
      <MonthNavigator
        className="mb-4"
        month={month}
        current={current}
        onChange={(m) => m <= current && setMonth(m)}
      />
      <div className="mx-auto max-w-sm">
        <div className="mb-1.5 grid grid-cols-7 gap-1.5 text-center text-xs text-muted">
          {['L', 'M', 'M', 'G', 'V', 'S', 'D'].map((l, i) => (
            <span key={i}>{l}</span>
          ))}
        </div>
        <div className="grid grid-cols-7 gap-1.5">
          {Array.from({ length: lead }, (_, i) => (
            <span key={`e${i}`} />
          ))}
          {days.map((d) => {
            const n = counts.get(d) ?? 0
            const first = n ? sessions.find((s) => s.day === d && isFinished(s)) : undefined
            return (
              <button
                key={d}
                type="button"
                disabled={!first}
                onClick={() => first && onOpen(first)}
                aria-label={`${formatDate(d)}: ${n ? `${n} allenamento` : 'nessun allenamento'}`}
                className={cn(
                  'flex aspect-square items-center justify-center rounded-xl text-sm tabular-nums transition',
                  n
                    ? 'bg-fitness font-semibold text-white active:scale-95'
                    : 'bg-surface-muted text-muted',
                  d > today && 'opacity-40',
                  d === today && 'ring-2 ring-text/70 ring-offset-2 ring-offset-surface',
                )}
              >
                {Number(d.slice(8))}
              </button>
            )
          })}
        </div>
      </div>
    </Card>
  )
}

/** Grafico del carico massimo per sessione di un esercizio, con record personale. */
export function LoadCard({
  sessions,
  className,
}: {
  sessions: WorkoutSession[]
  className?: string
}) {
  const exercises = useMemo(
    () =>
      loggedExercises(sessions).sort(
        (a, b) => b.sessions - a.sessions || b.last.localeCompare(a.last),
      ),
    [sessions],
  )
  const [picked, setPicked] = useState<string | null>(null)
  const key =
    picked && exercises.some((e) => e.key === picked) ? picked : (exercises[0]?.key ?? null)
  const points = useMemo(() => (key ? loadProgression(sessions, key) : []), [sessions, key])
  const pr = personalRecord(points)
  const first = points[0]
  const last = points[points.length - 1]
  const data = points.map((p, idx) => ({ ...p, idx, label: formatDayShort(p.day) }))
  const prIdx = pr ? points.indexOf(pr) : -1

  return (
    <Card className={className}>
      <CardHeader
        title="Progressione dei carichi"
        subtitle="Carico più alto di ogni sessione"
        icon={<TrendingUp className="size-5 text-fitness" />}
      />
      {!key ? (
        <EmptyState
          className="py-6"
          icon={<TrendingUp className="size-7" />}
          title="Ancora nessun carico"
          description="Completa un allenamento con i kg delle serie e qui vedrai come crescono."
        />
      ) : (
        <>
          <div
            className="-mx-1 mb-4 flex gap-2 overflow-x-auto px-1 pb-1"
            role="tablist"
            aria-label="Esercizio"
          >
            {exercises.map((e) => (
              <button
                key={e.key}
                type="button"
                role="tab"
                aria-selected={e.key === key}
                onClick={() => setPicked(e.key)}
                className="min-h-10 shrink-0 rounded-full bg-surface-muted px-4 text-sm font-medium text-muted transition aria-selected:bg-surface-strong aria-selected:text-on-strong"
              >
                {e.name}
              </button>
            ))}
          </div>
          <div className="mb-4 grid grid-cols-3 gap-3">
            <div>
              <div className="flex items-center gap-1 text-sm text-muted">
                <Trophy className="size-3.5 text-warning" /> Record
              </div>
              <div className="mt-1 text-xl font-bold tabular-nums">{formatKg(pr?.kg)}</div>
              <div className="text-xs text-muted">
                {pr?.reps ? `× ${pr.reps} · ` : ''}
                {pr && formatDayShort(pr.day)}
              </div>
            </div>
            <div>
              <div className="text-sm text-muted">Ultima volta</div>
              <div className="mt-1 text-xl font-bold tabular-nums">{formatKg(last?.kg)}</div>
              <div className="text-xs text-muted">{last && formatDayShort(last.day)}</div>
            </div>
            <div>
              <div className="text-sm text-muted">Dall'inizio</div>
              <div className="mt-1 text-xl font-bold tabular-nums">
                {first && last
                  ? `${last.kg - first.kg >= 0 ? '+' : '−'}${formatNumber(Math.abs(last.kg - first.kg), 2)} kg`
                  : '—'}
              </div>
              <div className="text-xs text-muted">
                {points.length} {points.length === 1 ? 'sessione' : 'sessioni'}
              </div>
            </div>
          </div>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={data} margin={{ top: 20, right: 28, left: -12, bottom: 0 }}>
                <CartesianGrid {...gridProps} />
                <XAxis
                  dataKey="idx"
                  {...axisProps}
                  interval="preserveStartEnd"
                  minTickGap={24}
                  tickFormatter={(i: number) => data[i]?.label ?? ''}
                />
                <YAxis
                  {...axisProps}
                  width={48}
                  domain={[
                    (min: number) => Math.max(0, Math.floor((min - 2.5) / 5) * 5),
                    (max: number) => Math.ceil((max + 2.5) / 5) * 5,
                  ]}
                  allowDecimals={false}
                  tickCount={5}
                  tickFormatter={(v: number) => formatNumber(v, 1)}
                />
                <Tooltip
                  cursor={{ stroke: tokenVar('border'), strokeWidth: 1 }}
                  content={({ active, payload }) =>
                    active && payload?.[0] ? (
                      <TooltipBox
                        title={formatDate(payload[0].payload.day)}
                        rows={[
                          ['Carico', formatKg(payload[0].payload.kg)],
                          ['Ripetizioni', payload[0].payload.reps ?? '—'],
                        ]}
                      />
                    ) : null
                  }
                />
                <Line
                  type="linear"
                  dataKey="kg"
                  stroke={tokenVar('fitness')}
                  strokeWidth={2}
                  isAnimationActive={false}
                  dot={(props: { cx?: number; cy?: number; index?: number }) => {
                    const { cx, cy, index } = props
                    if (cx == null || cy == null) return <g key={index} />
                    const isPr = index === prIdx
                    return (
                      <g key={index}>
                        <circle
                          cx={cx}
                          cy={cy}
                          r={isPr ? 7 : 4}
                          fill={tokenVar(isPr ? 'warning' : 'fitness')}
                          stroke={tokenVar('surface')}
                          strokeWidth={2}
                        />
                        {isPr && (
                          <text
                            x={cx}
                            y={cy - 13}
                            textAnchor="middle"
                            fontSize={11}
                            fontWeight={600}
                            fill={tokenVar('text')}
                          >
                            Record
                          </text>
                        )}
                      </g>
                    )
                  }}
                  activeDot={{ r: 6, stroke: tokenVar('surface'), strokeWidth: 2 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </>
      )}
    </Card>
  )
}

/** Ultime sessioni completate. */
export function HistoryCard({
  sessions,
  onOpen,
  className,
}: {
  sessions: WorkoutSession[]
  onOpen: (s: WorkoutSession) => void
  className?: string
}) {
  const [all, setAll] = useState(false)
  const done = sessions.filter(isFinished).reverse()
  const shown = all ? done : done.slice(0, 6)
  return (
    <Card className={className}>
      <CardHeader
        title="Storico sessioni"
        subtitle={done.length ? `${done.length} in totale` : undefined}
        icon={<History className="size-5 text-fitness" />}
      />
      {done.length === 0 ? (
        <p className="text-sm text-muted">Le sessioni completate compariranno qui.</p>
      ) : (
        <ul className="-mx-2 grid gap-1">
          {shown.map((s) => {
            const sum = sessionSummary(s)
            return (
              <li key={s.id}>
                <button
                  type="button"
                  onClick={() => onOpen(s)}
                  className="flex min-h-14 w-full items-center gap-3 rounded-2xl px-2 py-2 text-left transition hover:bg-surface-muted"
                >
                  <span className="flex size-11 shrink-0 flex-col items-center justify-center rounded-2xl bg-surface-muted leading-none">
                    <span className="text-base font-bold tabular-nums">
                      {Number(s.day.slice(8))}
                    </span>
                    <span className="text-[0.65rem] text-muted uppercase">
                      {formatDayShort(s.day).split(' ')[1]}
                    </span>
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-semibold">{s.name}</span>
                    <span className="block text-xs text-muted">
                      {formatTime(s.startedAt)} ·{' '}
                      {sum.minutes != null ? formatDuration(sum.minutes) : '—'} · {sum.setsDone}{' '}
                      serie
                      {sum.volume ? ` · ${formatNumber(sum.volume, 0)} kg` : ''}
                    </span>
                  </span>
                  {s.eventId && (
                    <CalendarCheck2
                      className="size-4 shrink-0 text-muted"
                      aria-label="Nel calendario"
                    />
                  )}
                </button>
              </li>
            )
          })}
        </ul>
      )}
      {done.length > 6 && (
        <button
          type="button"
          className="mt-2 min-h-10 text-sm font-semibold text-accent"
          onClick={() => setAll((v) => !v)}
        >
          {all ? 'Mostra meno' : `Mostra tutte (${done.length})`}
        </button>
      )}
    </Card>
  )
}
