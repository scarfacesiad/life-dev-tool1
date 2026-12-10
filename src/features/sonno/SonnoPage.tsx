import { useMemo, useState } from 'react'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { ChevronLeft, ChevronRight, Info, Moon, Plus, Settings2, Star } from 'lucide-react'
import { Button, Card, CardHeader, EmptyState, IconButton, ProgressRing } from '@/components/ui'
import { axisProps } from '@/components/charts/chartProps'
import { TooltipBox } from '@/components/charts/TooltipBox'
import { PageHeader } from '@/app/PageHeader'
import { useSetting } from '@/db/settings'
import type { SleepEntry } from '@/db/types'
import {
  addDaysKey,
  formatDayLong,
  formatDayShort,
  formatMinutes,
  WEEKDAY_LETTER,
  weekdayOf,
  weekStartKey,
} from '@/lib/dates'
import { timeToMinutes } from '@/lib/time'
import { cn } from '@/lib/cn'
import { useToday } from '@/lib/useToday'
import { tokenVar } from '@/theme/tokens'
import { useSleepEntries } from './api'
import { NightForm, TargetsSheet } from './NightForm'
import {
  averages,
  bedClock,
  dailySeries,
  durationMin,
  formatDelta,
  fromEvening,
  QUALITY_LABELS,
  regularity,
  REGULARITY_ZERO_AT,
  sleepDebt,
  targetDeviation,
  toEvening,
  wakeClock,
} from './stats'

type Period = 'week' | 'month'
type ChartTab = 'hours' | 'times'

const darkGrid = { stroke: 'rgb(255 255 255 / 0.08)', vertical: false } as const
const darkAxis = { ...axisProps, tick: { fill: 'rgb(255 255 255 / 0.55)', fontSize: 12 } } as const

export default function SonnoPage() {
  const today = useToday()
  const targets = useSetting('sleep')
  const [period, setPeriod] = useState<Period>('week')
  const [chart, setChart] = useState<ChartTab>('hours')
  const [anchor, setAnchor] = useState(today)
  const [form, setForm] = useState<{ entry?: SleepEntry } | null>(null)
  const [targetsOpen, setTargetsOpen] = useState(false)

  const from = period === 'week' ? weekStartKey(anchor) : addDaysKey(anchor, -29)
  const to = period === 'week' ? addDaysKey(from, 6) : anchor
  const step = period === 'week' ? 7 : 30
  const canGoNext = to < today

  // carico anche i 7 giorni prima (regolarità) e la settimana intera (debito)
  const loadFrom = addDaysKey(from, -7)
  const all = useSleepEntries(loadFrom, to > today ? to : today)

  const inPeriod = useMemo(() => all.filter((e) => e.day >= from && e.day <= to), [all, from, to])
  const series = useMemo(() => dailySeries(all, from, to), [all, from, to])
  const avg = averages(inPeriod)
  const lastDay = to < today ? to : today
  const last7 = all.filter((e) => e.day > addDaysKey(lastDay, -7) && e.day <= lastDay)
  const reg = regularity(last7)
  const dev = targetDeviation(inPeriod, targets)
  const debtWeek = weekStartKey(lastDay)
  const debt = sleepDebt(all, debtWeek, targets.targetHours)
  const targetMin = targets.targetHours * 60
  const todayEntry = all.find((e) => e.day === today)
  const recent = [...inPeriod].reverse()

  return (
    <>
      <PageHeader
        title="Sonno"
        actions={
          <IconButton label="Obiettivi di sonno" onClick={() => setTargetsOpen(true)}>
            <Settings2 className="size-5" />
          </IconButton>
        }
      />

      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted">
          Obiettivo: {formatMinutes(targetMin)} · a letto {targets.targetBedtime} · sveglia{' '}
          {targets.targetWake}
        </p>
        <Button icon={<Plus className="size-4" />} onClick={() => setForm({ entry: todayEntry })}>
          {todayEntry ? 'Modifica stanotte' : 'Registra notte'}
        </Button>
      </div>

      {/* Card principale stile Screen 3 */}
      <Card variant="strong" className="mb-5 md:p-7">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1">
            <IconButton
              label="Periodo precedente"
              variant="strong"
              size="sm"
              className="bg-white/10"
              onClick={() =>
                setAnchor(period === 'week' ? addDaysKey(from, -step) : addDaysKey(anchor, -step))
              }
            >
              <ChevronLeft className="size-5" />
            </IconButton>
            <span className="min-w-36 px-2 text-center text-lg font-medium">
              {formatDayShort(from)} – {formatDayShort(to)}
            </span>
            <IconButton
              label="Periodo successivo"
              variant="strong"
              size="sm"
              className="bg-white/10"
              disabled={!canGoNext}
              onClick={() => {
                const next = addDaysKey(period === 'week' ? from : anchor, step)
                setAnchor(next > today ? today : next)
              }}
            >
              <ChevronRight className="size-5" />
            </IconButton>
          </div>
          <PillTabs<Period>
            value={period}
            onChange={(p) => {
              setPeriod(p)
              setAnchor(today)
            }}
            options={[
              ['week', 'Settimana'],
              ['month', '30 giorni'],
            ]}
          />
        </div>

        <div className="mb-6 grid grid-cols-2 gap-x-6 gap-y-4 sm:grid-cols-3">
          <BigKpi value={avg ? <Duration min={avg.minutes} /> : '—'} label="Tempo di sonno medio" />
          <BigKpi value={avg?.bedtime ?? '—'} label="A letto in media" />
          <BigKpi value={avg?.wake ?? '—'} label="Sveglia in media" />
        </div>

        <PillTabs<ChartTab>
          className="mb-4"
          value={chart}
          onChange={setChart}
          options={[
            ['hours', 'Ore dormite'],
            ['times', 'Orari'],
          ]}
        />

        {inPeriod.length === 0 ? (
          <div className="flex h-60 flex-col items-center justify-center gap-3 text-center opacity-80">
            <Moon className="size-8" />
            <p className="text-sm">Nessuna notte registrata in questo periodo.</p>
          </div>
        ) : chart === 'hours' ? (
          <HoursChart series={series} targetMin={targetMin} period={period} />
        ) : (
          <TimesChart
            series={series}
            period={period}
            targetBed={targets.targetBedtime}
            targetWake={targets.targetWake}
          />
        )}
      </Card>

      <div className="mb-5 grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader title="Regolarità" subtitle="Ultimi 7 giorni" />
          {reg ? (
            <div className="flex items-center gap-4">
              <ProgressRing
                value={reg.score / 100}
                size={72}
                stroke={7}
                color="sonno"
                label={`Regolarità ${reg.score} su 100`}
              >
                <span className="text-lg font-bold tabular-nums">{reg.score}</span>
              </ProgressRing>
              <div className="text-sm">
                <div className="font-semibold">
                  {reg.score >= 80
                    ? 'Molto regolare'
                    : reg.score >= 55
                      ? 'Abbastanza regolare'
                      : 'Orari irregolari'}
                </div>
                <div className="text-muted">
                  Variazione: letto ±{reg.sdBed} min, sveglia ±{reg.sdWake} min
                </div>
              </div>
            </div>
          ) : (
            <p className="text-sm text-muted">Servono almeno 2 notti negli ultimi 7 giorni.</p>
          )}
          <p className="mt-4 flex gap-2 text-xs text-muted">
            <Info className="mt-0.5 size-3.5 shrink-0" />
            Misura quanto cambiano gli orari di letto e sveglia da una notte all'altra (deviazione
            standard). Stessi orari ogni notte = 100; una variazione media di {
              REGULARITY_ZERO_AT
            }{' '}
            minuti o più = 0.
          </p>
        </Card>

        <Card>
          <CardHeader title="Rispetto agli orari target" subtitle="Media del periodo" />
          {dev ? (
            <div className="grid gap-3">
              <DeviationRow label="A letto" target={targets.targetBedtime} delta={dev.bed} />
              <DeviationRow label="Sveglia" target={targets.targetWake} delta={dev.wake} />
            </div>
          ) : (
            <p className="text-sm text-muted">Nessun dato nel periodo.</p>
          )}
        </Card>

        <Card>
          <CardHeader
            title="Debito di sonno"
            subtitle={`Settimana ${formatDayShort(debtWeek)} – ${formatDayShort(addDaysKey(debtWeek, 6))}`}
          />
          {debt.nights ? (
            <>
              <div
                className={cn(
                  'text-3xl font-bold tabular-nums',
                  debt.minutes > 0 ? 'text-danger' : 'text-success',
                )}
              >
                {debt.minutes > 0
                  ? formatMinutes(debt.minutes)
                  : debt.minutes < 0
                    ? `+${formatMinutes(-debt.minutes)}`
                    : '0m'}
              </div>
              <p className="mt-1 text-sm text-muted">
                {debt.minutes > 0
                  ? `di sonno in meno rispetto all'obiettivo`
                  : debt.minutes < 0
                    ? 'in più rispetto all’obiettivo: nessun debito'
                    : 'esattamente in linea con l’obiettivo'}{' '}
                ({debt.nights} {debt.nights === 1 ? 'notte registrata' : 'notti registrate'})
              </p>
            </>
          ) : (
            <p className="text-sm text-muted">Nessuna notte registrata questa settimana.</p>
          )}
        </Card>
      </div>

      <Card padded={false}>
        <div className="px-5 pt-5">
          <CardHeader title="Notti del periodo" className="mb-2" />
        </div>
        {recent.length === 0 ? (
          <EmptyState
            icon={<Moon className="size-7" />}
            title="Nessuna notte"
            description="Registra a che ora sei andato a letto e a che ora ti sei svegliato."
            actionLabel="Registra notte"
            onAction={() => setForm({})}
          />
        ) : (
          <ul className="divide-y divide-border">
            {recent.map((e) => {
              const min = durationMin(e)
              return (
                <li key={e.id}>
                  <button
                    type="button"
                    onClick={() => setForm({ entry: e })}
                    className="flex min-h-16 w-full items-center gap-3 px-5 py-3 text-left transition hover:bg-surface-muted/60"
                  >
                    <span className="min-w-0 flex-1">
                      <span className="block font-medium first-letter:uppercase">
                        {e.day === today ? 'Stanotte' : formatDayLong(e.day)}
                      </span>
                      <span className="block truncate text-xs text-muted">
                        {bedClock(e)} → {wakeClock(e)}
                        {e.quality && ` · ${QUALITY_LABELS[e.quality]}`}
                        {e.notes && ` · ${e.notes}`}
                      </span>
                    </span>
                    {e.quality && (
                      <span
                        className="flex items-center gap-0.5 text-xs text-muted"
                        aria-label={`Qualità ${e.quality} su 5`}
                      >
                        <Star className="size-3.5 fill-current" />
                        {e.quality}
                      </span>
                    )}
                    <span
                      className={cn(
                        'w-20 text-right font-semibold tabular-nums',
                        min < targetMin && 'text-muted',
                      )}
                    >
                      {formatMinutes(min)}
                    </span>
                  </button>
                </li>
              )
            })}
          </ul>
        )}
        {recent.length > 0 && (
          <div className="p-4">
            <Button
              variant="secondary"
              block
              icon={<Plus className="size-4" />}
              onClick={() => setForm({})}
            >
              Aggiungi un'altra notte
            </Button>
          </div>
        )}
      </Card>

      <NightForm open={!!form} onClose={() => setForm(null)} entry={form?.entry} />
      <TargetsSheet open={targetsOpen} onClose={() => setTargetsOpen(false)} />
    </>
  )
}

type Series = ReturnType<typeof dailySeries>

function xTick(period: Period) {
  return (d: string) =>
    period === 'week' ? WEEKDAY_LETTER[weekdayOf(d)].toLowerCase() : formatDayShort(d)
}

function HoursChart({
  series,
  targetMin,
  period,
}: {
  series: Series
  targetMin: number
  period: Period
}) {
  const max = Math.max(targetMin, ...series.map((s) => s.minutes ?? 0))
  const top = Math.ceil(max / 120) * 120
  const below = 'color-mix(in srgb, var(--ul-sonno) 45%, white)'
  return (
    <>
      <div className="mb-3 flex gap-4 text-xs opacity-70">
        <span className="flex items-center gap-1.5">
          <span className="size-2.5 rounded-full" style={{ background: tokenVar('sonno') }} />
          Obiettivo raggiunto
        </span>
        <span className="flex items-center gap-1.5">
          <span className="size-2.5 rounded-full" style={{ background: below }} />
          Sotto l'obiettivo
        </span>
      </div>
      <div
        className="h-60"
        role="img"
        aria-label="Grafico a barre delle ore dormite con la linea dell'obiettivo"
      >
        <ResponsiveContainer>
          <BarChart
            data={series}
            margin={{ top: 8, right: 4, bottom: 0, left: -12 }}
            barCategoryGap={period === 'week' ? '30%' : '18%'}
          >
            <CartesianGrid {...darkGrid} />
            <XAxis
              dataKey="day"
              {...darkAxis}
              interval={period === 'week' ? 0 : 4}
              tickFormatter={xTick(period)}
            />
            <YAxis
              {...darkAxis}
              width={40}
              domain={[0, top]}
              ticks={Array.from({ length: top / 120 + 1 }, (_, i) => i * 120)}
              tickFormatter={(v: number) => `${v / 60}h`}
            />
            <Tooltip
              cursor={{ fill: 'rgb(255 255 255 / 0.06)', radius: 8 }}
              content={({ active, payload }) => {
                const p = payload?.[0]?.payload as Series[number] | undefined
                if (!active || !p) return null
                return (
                  <TooltipBox
                    title={formatDayLong(p.day)}
                    rows={
                      p.entry
                        ? [
                            ['Dormito', formatMinutes(p.minutes!)],
                            ['Orari', `${bedClock(p.entry)} → ${wakeClock(p.entry)}`],
                            ['Obiettivo', formatDelta(p.minutes! - targetMin)],
                          ]
                        : [['', 'Nessun dato']]
                    }
                  />
                )
              }}
            />
            <ReferenceLine
              y={targetMin}
              stroke="rgb(255 255 255 / 0.6)"
              strokeDasharray="4 4"
              label={{
                value: `Obiettivo ${formatMinutes(targetMin)}`,
                position: 'insideTopRight',
                fill: 'rgb(255 255 255 / 0.7)',
                fontSize: 11,
              }}
            />
            <Bar dataKey="minutes" radius={[4, 4, 0, 0]} maxBarSize={36} animationDuration={350}>
              {series.map((s) => (
                <Cell
                  key={s.day}
                  fill={s.minutes != null && s.minutes >= targetMin ? tokenVar('sonno') : below}
                />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </>
  )
}

function TimesChart({
  series,
  period,
  targetBed,
  targetWake,
}: {
  series: Series
  period: Period
  targetBed: string
  targetWake: string
}) {
  const tBed = toEvening(timeToMinutes(targetBed))
  let tWake = toEvening(timeToMinutes(targetWake))
  if (tWake < tBed) tWake += 1440
  const ranges = series.flatMap((s) => (s.range ? s.range : []))
  const lo = Math.floor((Math.min(tBed, ...ranges) - 30) / 60) * 60
  const hi = Math.ceil((Math.max(tWake, ...ranges) + 30) / 60) * 60
  const span = hi - lo
  const stepTick = span > 14 * 60 ? 180 : 120
  const ticks: number[] = []
  for (let t = Math.ceil(lo / stepTick) * stepTick; t <= hi; t += stepTick) ticks.push(t)

  return (
    <>
      <div className="mb-3 flex flex-wrap gap-4 text-xs opacity-70">
        <span className="flex items-center gap-1.5">
          <span className="h-3 w-1.5 rounded-full" style={{ background: tokenVar('sonno') }} />
          Da quando vai a letto a quando ti svegli
        </span>
        <span className="flex items-center gap-1.5">
          <span className="w-4 border-t border-dashed border-white/60" />
          Orari target
        </span>
      </div>
      <div
        className="h-72"
        role="img"
        aria-label="Grafico degli orari di letto e sveglia per notte"
      >
        <ResponsiveContainer>
          <BarChart
            data={series}
            margin={{ top: 8, right: 8, bottom: 0, left: -4 }}
            barCategoryGap={period === 'week' ? '38%' : '22%'}
          >
            <CartesianGrid {...darkGrid} />
            <XAxis
              dataKey="day"
              {...darkAxis}
              interval={period === 'week' ? 0 : 4}
              tickFormatter={xTick(period)}
            />
            <YAxis
              {...darkAxis}
              reversed
              width={48}
              domain={[lo, hi]}
              ticks={ticks}
              allowDataOverflow
              tickFormatter={(v: number) => fromEvening(v)}
            />
            <Tooltip
              cursor={{ fill: 'rgb(255 255 255 / 0.06)', radius: 8 }}
              content={({ active, payload }) => {
                const p = payload?.[0]?.payload as Series[number] | undefined
                if (!active || !p) return null
                return (
                  <TooltipBox
                    title={formatDayLong(p.day)}
                    rows={
                      p.entry
                        ? [
                            [
                              'A letto',
                              `${bedClock(p.entry)} (${formatDelta(p.range![0] - tBed)})`,
                            ],
                            [
                              'Sveglia',
                              `${wakeClock(p.entry)} (${formatDelta(p.range![1] - tWake)})`,
                            ],
                            ['Dormito', formatMinutes(p.minutes!)],
                          ]
                        : [['', 'Nessun dato']]
                    }
                  />
                )
              }}
            />
            <ReferenceLine y={tBed} stroke="rgb(255 255 255 / 0.55)" strokeDasharray="4 4" />
            <ReferenceLine y={tWake} stroke="rgb(255 255 255 / 0.55)" strokeDasharray="4 4" />
            <Bar
              dataKey="range"
              fill={tokenVar('sonno')}
              radius={4}
              maxBarSize={28}
              animationDuration={350}
            />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </>
  )
}

function PillTabs<T extends string>({
  value,
  onChange,
  options,
  className,
}: {
  value: T
  onChange: (v: T) => void
  options: Array<[T, string]>
  className?: string
}) {
  return (
    <div role="tablist" className={cn('flex flex-wrap gap-2', className)}>
      {options.map(([v, label]) => (
        <button
          key={v}
          type="button"
          role="tab"
          aria-selected={v === value}
          onClick={() => onChange(v)}
          className="touch-target min-h-10 rounded-full bg-white/10 px-4 text-sm font-medium transition hover:bg-white/15 aria-selected:bg-on-strong aria-selected:text-surface-strong"
        >
          {label}
        </button>
      ))}
    </div>
  )
}

function Duration({ min }: { min: number }) {
  const m = Math.round(min)
  return (
    <>
      {Math.floor(m / 60)}
      <span className="text-[0.55em] font-medium">h </span>
      {m % 60}
      <span className="text-[0.55em] font-medium">m</span>
    </>
  )
}

function BigKpi({ value, label }: { value: React.ReactNode; label: string }) {
  return (
    <div>
      <div className="text-4xl leading-none font-semibold tracking-tight tabular-nums md:text-5xl">
        {value}
      </div>
      <div className="mt-1.5 text-sm opacity-70">{label}</div>
    </div>
  )
}

function DeviationRow({ label, target, delta }: { label: string; target: string; delta: number }) {
  const late = delta > 0
  return (
    <div className="flex items-center justify-between gap-3 rounded-2xl bg-surface-muted px-4 py-3">
      <div>
        <div className="text-sm font-medium">{label}</div>
        <div className="text-xs text-muted">target {target}</div>
      </div>
      <div className="text-right">
        <div className={cn('font-bold tabular-nums', Math.abs(delta) >= 30 && 'text-warning')}>
          {formatDelta(delta)}
        </div>
        <div className="text-xs text-muted">
          {Math.abs(delta) < 1 ? 'perfetto' : late ? 'più tardi' : 'prima'}
        </div>
      </div>
    </div>
  )
}
