import { useState } from 'react'
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { format } from 'date-fns'
import { it } from 'date-fns/locale'
import {
  ArrowDownRight,
  ArrowUpRight,
  ChartColumn,
  ChevronLeft,
  ChevronRight,
  Flame,
  Footprints,
  History,
  Medal,
  Minus,
  Plus,
  Trophy,
} from 'lucide-react'
import { Button, Card, CardHeader, IconButton, SegmentedControl } from '@/components/ui'
import { axisProps, barCursor, gridProps } from '@/components/charts/chartProps'
import { TooltipBox } from '@/components/charts/TooltipBox'
import type { DayKey, Run } from '@/db/types'
import { cn } from '@/lib/cn'
import {
  formatDate,
  formatDayLong,
  formatDayShort,
  formatMonth,
  parseMonth,
  WEEKDAY_LETTER,
  WEEKDAY_SHORT,
  weekdayOf,
} from '@/lib/dates'
import { formatNumber } from '@/lib/numbers'
import { tokenVar } from '@/theme/tokens'
import {
  bestRunWeekStreak,
  buckets,
  defaultGrouping,
  formatKm,
  formatPace,
  formatRunDuration,
  MEDALS,
  paceSecPerKm,
  periodOf,
  periodStats,
  rankByDistance,
  rankByPace,
  runWeekStreak,
  shiftPeriod,
  sumKm,
  weekRangeLabel,
  type Bucket,
  type Grouping,
  type Period,
  type RankScope,
  type Zoom,
} from './stats'

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`

/** Card principale (accent): km della settimana, corse, settimane di fila, "Aggiungi corsa". */
export function RunHeroCard({
  runs,
  today,
  onAdd,
}: {
  runs: Run[]
  today: DayKey
  onAdd: () => void
}) {
  const week = periodStats(runs, periodOf('week', today))
  const streak = runWeekStreak(runs, today)
  return (
    <Card variant="accent" className="relative flex flex-col overflow-hidden">
      <div
        className="pointer-events-none absolute -top-16 -right-16 size-48 rounded-full border-[18px] border-white/10"
        aria-hidden
      />
      <div className="text-sm font-medium opacity-85">Corsa · questa settimana</div>
      {runs.length === 0 ? (
        <>
          <h2 className="mt-1 text-2xl leading-tight font-semibold tracking-tight">
            Registra la tua prima corsa
          </h2>
          <p className="mt-2 text-sm opacity-90">
            Km, durata facoltativa e note: il passo medio lo calcolo io.
          </p>
        </>
      ) : (
        <>
          <div className="mt-2 flex items-baseline gap-1.5">
            <span className="text-5xl leading-none font-bold tracking-tight tabular-nums">
              {formatNumber(week.km, 1)}
            </span>
            <span className="text-xl font-semibold opacity-90">km</span>
          </div>
          <p className="mt-2 text-sm opacity-90">
            {week.count ? plural(week.count, 'corsa', 'corse') : 'Nessuna corsa ancora'}
            {week.avgPace != null && ` · passo medio ${formatPace(week.avgPace)}`}
          </p>
          <p className="mt-1 flex items-start gap-1.5 text-sm font-medium">
            <Flame className="mt-0.5 size-4 shrink-0" aria-hidden />
            {streak > 0
              ? `${plural(streak, 'settimana', 'settimane')} di fila con almeno una corsa`
              : 'Corri questa settimana per iniziare una serie'}
          </p>
          <ul className="mt-5 grid grid-cols-7 gap-1.5" aria-label="Km per giorno della settimana">
            {buckets(runs, periodOf('week', today), 'day').map((b) => (
              <li
                key={b.key}
                aria-label={`${formatDayLong(b.from)}: ${b.km ? formatKm(b.km, 1) : 'nessuna corsa'}`}
                className={cn(
                  'flex min-h-14 flex-col items-center justify-center gap-0.5 rounded-2xl text-xs',
                  b.km ? 'bg-white font-semibold text-accent' : 'bg-white/12',
                  b.from > today && 'opacity-50',
                  b.from === today && !b.km && 'ring-2 ring-white/60',
                )}
              >
                <span className={cn(!b.km && 'opacity-80')}>
                  {WEEKDAY_LETTER[weekdayOf(b.from)]}
                </span>
                <span className="tabular-nums">{b.km ? formatNumber(b.km, 1) : '·'}</span>
              </li>
            ))}
          </ul>
        </>
      )}
      <div className="mt-auto flex flex-wrap gap-2 pt-5">
        <Button variant="light" icon={<Plus className="size-4" />} onClick={onAdd}>
          Aggiungi corsa
        </Button>
      </div>
    </Card>
  )
}

const ZOOMS: Array<{ value: Zoom; label: string }> = [
  { value: 'week', label: 'Settimana' },
  { value: 'month', label: 'Mese' },
  { value: 'year', label: 'Anno' },
]

const PREV_LABEL: Record<Zoom, string> = {
  week: 'la settimana prima',
  month: 'il mese prima',
  year: "l'anno prima",
}
const CURRENT_LABEL: Record<Zoom, string> = {
  week: 'Questa settimana',
  month: 'Questo mese',
  year: "Quest'anno",
}

function periodTitle(p: Period) {
  if (p.zoom === 'week') {
    const sameMonth = p.from.slice(0, 7) === p.to.slice(0, 7)
    return sameMonth
      ? `${weekRangeLabel(p.from, p.to)} ${p.to.slice(0, 4)}`
      : `${formatDayShort(p.from)} – ${formatDayShort(p.to)} ${p.to.slice(0, 4)}`
  }
  if (p.zoom === 'month') return formatMonth(p.from.slice(0, 7))
  return p.from.slice(0, 4)
}

function bucketTitle(b: Bucket, grouping: Grouping) {
  if (grouping === 'day') return formatDayLong(b.from)
  if (grouping === 'week') return `Settimana ${weekRangeLabel(b.from, b.to)}`
  return formatMonth(b.key)
}

function tickLabel(b: Bucket, grouping: Grouping, zoom: Zoom) {
  if (grouping === 'month') return format(parseMonth(b.key), 'MMM', { locale: it })
  if (grouping === 'week') return weekRangeLabel(b.from, b.to).split(' ')[0]
  if (zoom === 'week') return WEEKDAY_SHORT[weekdayOf(b.from)]
  const d = Number(b.from.slice(8))
  return d === 1 || d % 5 === 0 ? String(d) : ''
}

/** Grafico dei km con zoom Settimana / Mese / Anno, frecce, dettaglio al tocco e statistiche. */
export function KmChartCard({
  runs,
  today,
  onOpenRun,
  className,
}: {
  runs: Run[]
  today: DayKey
  onOpenRun: (r: Run) => void
  className?: string
}) {
  const [zoom, setZoom] = useState<Zoom>('week')
  const [anchor, setAnchor] = useState(today)
  const [monthByWeek, setMonthByWeek] = useState(false)
  const [selected, setSelected] = useState<string | null>(null)

  const period = periodOf(zoom, anchor)
  const isCurrent = period.from <= today && today <= period.to
  const grouping: Grouping = zoom === 'month' && monthByWeek ? 'week' : defaultGrouping(zoom)
  const data = buckets(runs, period, grouping).map((b) => ({
    ...b,
    label: tickLabel(b, grouping, zoom),
    future: b.from > today,
  }))
  const stats = periodStats(runs, period)
  const picked = data.find((b) => b.key === selected && b.runs.length)

  const move = (n: number) => {
    setAnchor(shiftPeriod(period, n).from)
    setSelected(null)
  }

  return (
    <Card className={className}>
      <CardHeader
        title="Km corsi"
        icon={<ChartColumn className="size-5 text-fitness" />}
        action={
          <SegmentedControl<Zoom>
            size="sm"
            ariaLabel="Zoom del grafico"
            value={zoom}
            onChange={(z) => {
              setZoom(z)
              setSelected(null)
            }}
            options={ZOOMS}
          />
        }
      />

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <div className="flex items-center rounded-full bg-surface-muted p-1">
          <IconButton label="Periodo precedente" size="sm" variant="ghost" onClick={() => move(-1)}>
            <ChevronLeft className="size-5" />
          </IconButton>
          <span className="min-w-36 px-2 text-center text-sm font-semibold first-letter:uppercase">
            {periodTitle(period)}
          </span>
          <IconButton
            label="Periodo successivo"
            size="sm"
            variant="ghost"
            disabled={isCurrent}
            onClick={() => move(1)}
          >
            <ChevronRight className="size-5" />
          </IconButton>
        </div>
        {!isCurrent && (
          <button
            type="button"
            onClick={() => {
              setAnchor(today)
              setSelected(null)
            }}
            className="min-h-10 rounded-full px-3 text-sm font-medium text-accent"
          >
            {CURRENT_LABEL[zoom]}
          </button>
        )}
        {zoom === 'month' && (
          <SegmentedControl<'day' | 'week'>
            size="sm"
            className="ml-auto"
            ariaLabel="Barre del mese"
            value={monthByWeek ? 'week' : 'day'}
            onChange={(v) => {
              setMonthByWeek(v === 'week')
              setSelected(null)
            }}
            options={[
              { value: 'day', label: 'Giorni' },
              { value: 'week', label: 'Settimane' },
            ]}
          />
        )}
      </div>

      <div
        className="h-56"
        role="img"
        aria-label={`Km corsi: ${periodTitle(period)}, ${formatKm(stats.km, 1)} in totale`}
      >
        <ResponsiveContainer>
          <BarChart
            data={data}
            margin={{ top: 8, right: 4, bottom: 0, left: -18 }}
            barCategoryGap={grouping === 'day' && zoom === 'month' ? '20%' : '30%'}
          >
            <CartesianGrid {...gridProps} />
            <XAxis
              dataKey="key"
              {...axisProps}
              interval={0}
              tickFormatter={(_, i) => data[i]?.label ?? ''}
            />
            <YAxis
              {...axisProps}
              width={40}
              allowDecimals={false}
              tickFormatter={(v: number) => formatNumber(v, 0)}
            />
            <Tooltip
              cursor={barCursor}
              content={({ active, payload }) => {
                if (!active || !payload?.length) return null
                const b = payload[0].payload as Bucket
                const rows: Array<[string, string]> = [
                  ['Km', formatKm(b.km)],
                  ['Corse', String(b.runs.length)],
                ]
                if (b.runs.length > 1 && b.runs.length <= 4)
                  b.runs.forEach((r, i) => rows.push([`${i + 1}ª corsa`, formatKm(r.km)]))
                const timedKm = sumKm(b.runs.filter((r) => r.durationSec))
                const sec = b.runs.reduce((t, r) => t + (r.durationSec ?? 0), 0)
                if (timedKm > 0) rows.push(['Passo medio', formatPace(sec / timedKm)])
                return <TooltipBox title={bucketTitle(b, grouping)} rows={rows} />
              }}
            />
            <Bar
              dataKey="km"
              fill={tokenVar('fitness')}
              radius={[4, 4, 0, 0]}
              maxBarSize={zoom === 'month' && grouping === 'day' ? 16 : 36}
              animationDuration={350}
              className="cursor-pointer"
              onClick={(_, i) => setSelected(data[i]?.key ?? null)}
            />
          </BarChart>
        </ResponsiveContainer>
      </div>

      {picked && (
        <div className="mt-3 rounded-2xl bg-surface-muted p-3">
          <div className="mb-1 flex items-center justify-between gap-2 px-1">
            <span className="text-sm font-semibold first-letter:uppercase">
              {bucketTitle(picked, grouping)}
            </span>
            <span className="text-sm font-semibold tabular-nums">{formatKm(picked.km, 1)}</span>
          </div>
          <ul className="grid gap-1">
            {picked.runs.map((r) => (
              <li key={r.id}>
                <RunRow run={r} onOpen={onOpenRun} showDate={grouping !== 'day'} compact />
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Card variant="muted" className="p-4">
          <div className="text-sm opacity-60">Km totali</div>
          <div className="mt-1 text-2xl leading-none font-bold tabular-nums">
            {formatNumber(stats.km, 1)}
            <span className="ml-0.5 text-base font-semibold">km</span>
          </div>
          <ChangeLine change={stats.change} previousKm={stats.previousKm} zoom={zoom} />
        </Card>
        <Card variant="muted" className="p-4">
          <div className="text-sm opacity-60">Corse</div>
          <div className="mt-1 text-2xl leading-none font-bold tabular-nums">{stats.count}</div>
          <div className="mt-1 text-xs opacity-60">
            {stats.avgPace != null ? `passo ${formatPace(stats.avgPace)}` : 'nel periodo'}
          </div>
        </Card>
        <Card variant="muted" className="p-4">
          <div className="text-sm opacity-60">Media</div>
          <div className="mt-1 text-2xl leading-none font-bold tabular-nums">
            {stats.avgKm != null ? formatNumber(stats.avgKm, 1) : '—'}
            {stats.avgKm != null && <span className="ml-0.5 text-base font-semibold">km</span>}
          </div>
          <div className="mt-1 text-xs opacity-60">per corsa</div>
        </Card>
        <Card variant="muted" className="p-4">
          <div className="text-sm opacity-60">Più lunga</div>
          <div className="mt-1 text-2xl leading-none font-bold tabular-nums">
            {stats.longest ? formatNumber(stats.longest.km, 1) : '—'}
            {stats.longest && <span className="ml-0.5 text-base font-semibold">km</span>}
          </div>
          <div className="mt-1 text-xs opacity-60">
            {stats.longest ? formatDate(stats.longest.day) : 'nel periodo'}
          </div>
        </Card>
      </div>
    </Card>
  )
}

function ChangeLine({
  change,
  previousKm,
  zoom,
}: {
  change: number | null
  previousKm: number
  zoom: Zoom
}) {
  if (change == null)
    return <div className="mt-1 text-xs opacity-60">nessuna corsa {PREV_LABEL[zoom]}</div>
  const Icon = change > 0 ? ArrowUpRight : change < 0 ? ArrowDownRight : Minus
  return (
    <div
      title={`Rispetto a ${PREV_LABEL[zoom]}: ${formatKm(previousKm, 1)}`}
      className={cn(
        'mt-1 flex items-center gap-0.5 text-xs font-medium whitespace-nowrap',
        change > 0 ? 'text-success' : change < 0 ? 'text-danger' : 'text-muted',
      )}
    >
      <Icon className="size-3.5 shrink-0" aria-hidden />
      <span className="tabular-nums">
        {change > 0 ? '+' : change < 0 ? '−' : ''}
        {formatNumber(Math.abs(change), 0)}%
      </span>
      <span className="font-normal opacity-80">vs {formatNumber(previousKm, 1)}</span>
    </div>
  )
}

/** Riga di una corsa (lista, classifica, dettaglio della barra). */
function RunRow({
  run,
  onOpen,
  showDate = true,
  compact,
  lead,
  main,
}: {
  run: Run
  onOpen: (r: Run) => void
  showDate?: boolean
  compact?: boolean
  lead?: React.ReactNode
  main?: React.ReactNode
}) {
  const pace = paceSecPerKm(run)
  const bits = [
    showDate && formatDate(run.day),
    run.durationSec != null && formatRunDuration(run.durationSec),
    pace != null && !main && formatPace(pace),
    main && formatKm(run.km),
  ].filter(Boolean)
  return (
    <button
      type="button"
      onClick={() => onOpen(run)}
      className={cn(
        'flex w-full items-center gap-3 rounded-2xl px-2 text-left transition hover:bg-surface-muted',
        compact ? 'min-h-11 py-1.5 hover:bg-surface' : 'min-h-14 py-2',
      )}
    >
      {lead}
      <span className="min-w-0 flex-1">
        <span className="block font-semibold tabular-nums">{main ?? formatKm(run.km)}</span>
        <span className="block truncate text-xs text-muted">
          {bits.join(' · ') || 'Senza durata'}
          {run.notes && ` · ${run.notes}`}
        </span>
      </span>
    </button>
  )
}

/** Record di sempre. */
export function RunRecordsCard({ runs }: { runs: Run[] }) {
  const longest = rankByDistance(runs, 'all', '')[0]
  const fastest = rankByPace(runs, 'all', '')[0]
  const bestWeek = (() => {
    const map = new Map<DayKey, number>()
    for (const r of runs) {
      const w = periodOf('week', r.day).from
      map.set(w, (map.get(w) ?? 0) + r.km)
    }
    let best: [DayKey, number] | null = null
    for (const e of map) if (!best || e[1] > best[1]) best = e
    return best
  })()
  const streak = bestRunWeekStreak(runs)
  const total = sumKm(runs)

  const item = (icon: React.ReactNode, label: string, value: string, hint: string) => (
    <div className="flex items-center gap-3 rounded-2xl bg-surface-muted px-3 py-2.5">
      <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-surface text-fitness">
        {icon}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-xs text-muted">{label}</span>
        <span className="block truncate font-semibold tabular-nums">{value}</span>
      </span>
      <span className="shrink-0 text-right text-xs text-muted">{hint}</span>
    </div>
  )

  return (
    <Card>
      <CardHeader
        title="Record"
        subtitle={`${formatNumber(total, 1)} km in ${plural(runs.length, 'corsa', 'corse')}`}
        icon={<Trophy className="size-5 text-fitness" />}
      />
      <div className="grid gap-2">
        {item(
          <Footprints className="size-4" />,
          'Corsa più lunga',
          longest ? formatKm(longest.km) : '—',
          longest ? formatDate(longest.day) : '',
        )}
        {item(
          <Medal className="size-4" />,
          'Passo migliore',
          fastest ? formatPace(paceSecPerKm(fastest)) : '—',
          fastest ? `${formatKm(fastest.km, 1)} · ${formatDate(fastest.day)}` : 'serve la durata',
        )}
        {item(
          <ChartColumn className="size-4" />,
          'Settimana migliore',
          bestWeek ? formatKm(Math.round(bestWeek[1] * 1000) / 1000, 1) : '—',
          bestWeek ? `dal ${formatDayShort(bestWeek[0])}` : '',
        )}
        {item(
          <Flame className="size-4" />,
          'Settimane di fila',
          streak ? plural(streak, 'settimana', 'settimane') : '—',
          'record',
        )}
      </div>
    </Card>
  )
}

/** Filtri della classifica: "Sempre", anno e mese correnti per nome (più corti di "Questo mese"). */
const scopes = (today: DayKey): Array<{ value: RankScope; label: string; aria: string }> => [
  { value: 'all', label: 'Sempre', aria: 'Di sempre' },
  { value: 'year', label: today.slice(0, 4), aria: "Quest'anno" },
  {
    value: 'month',
    label: format(parseMonth(today.slice(0, 7)), 'LLLL', { locale: it }).replace(/^./, (c) =>
      c.toUpperCase(),
    ),
    aria: 'Questo mese',
  },
]

/** Classifica delle corse per distanza o per passo, con filtri di periodo. */
export function RankingCard({
  runs,
  today,
  onOpenRun,
}: {
  runs: Run[]
  today: DayKey
  onOpenRun: (r: Run) => void
}) {
  const [by, setBy] = useState<'km' | 'pace'>('km')
  const [scope, setScope] = useState<RankScope>('all')
  const [all, setAll] = useState(false)
  const list = by === 'km' ? rankByDistance(runs, scope, today) : rankByPace(runs, scope, today)
  const shown = all ? list : list.slice(0, 10)

  return (
    <Card>
      <CardHeader
        title="Classifica"
        icon={<Trophy className="size-5 text-fitness" />}
        action={
          <SegmentedControl<'km' | 'pace'>
            size="sm"
            ariaLabel="Ordina per"
            value={by}
            onChange={setBy}
            options={[
              { value: 'km', label: 'Distanza' },
              { value: 'pace', label: 'Passo' },
            ]}
          />
        }
      />
      <div
        className="-mx-1 mb-3 flex gap-2 overflow-x-auto px-1 pb-1"
        role="group"
        aria-label="Periodo"
      >
        {scopes(today).map((s) => (
          <button
            key={s.value}
            type="button"
            title={s.aria}
            aria-pressed={scope === s.value}
            onClick={() => setScope(s.value)}
            className="min-h-10 shrink-0 rounded-full bg-surface-muted px-3.5 text-sm font-medium transition aria-pressed:bg-surface-strong aria-pressed:text-on-strong"
          >
            {s.label}
          </button>
        ))}
      </div>
      {list.length === 0 ? (
        <p className="py-4 text-sm text-muted">
          {by === 'pace' && runs.some((r) => r.durationSec == null)
            ? 'Nessuna corsa con la durata in questo periodo: aggiungila per vedere il passo.'
            : 'Nessuna corsa in questo periodo.'}
        </p>
      ) : (
        <ol className="-mx-2 grid gap-1">
          {shown.map((r, i) => (
            <li key={r.id}>
              <RunRow
                run={r}
                onOpen={onOpenRun}
                main={by === 'pace' ? formatPace(paceSecPerKm(r)) : undefined}
                lead={
                  <span
                    className={cn(
                      'flex size-10 shrink-0 items-center justify-center rounded-full tabular-nums',
                      i < 3 ? 'text-2xl' : 'bg-surface-muted text-sm font-semibold text-muted',
                    )}
                    aria-label={`${i + 1}º posto`}
                  >
                    {i < 3 ? MEDALS[i] : i + 1}
                  </span>
                }
              />
            </li>
          ))}
        </ol>
      )}
      {list.length > 10 && (
        <button
          type="button"
          className="mt-2 min-h-10 text-sm font-semibold text-accent"
          onClick={() => setAll((v) => !v)}
        >
          {all ? 'Mostra meno' : `Mostra tutte (${list.length})`}
        </button>
      )}
    </Card>
  )
}

/** Ultime corse, dalla più recente. */
export function RecentRunsCard({ runs, onOpenRun }: { runs: Run[]; onOpenRun: (r: Run) => void }) {
  const [all, setAll] = useState(false)
  const recent = [...runs].reverse()
  const shown = all ? recent : recent.slice(0, 6)
  return (
    <Card>
      <CardHeader
        title="Ultime corse"
        subtitle="Tocca per modificare"
        icon={<History className="size-5 text-fitness" />}
      />
      <ul className="-mx-2 grid gap-1">
        {shown.map((r) => (
          <li key={r.id}>
            <RunRow
              run={r}
              onOpen={onOpenRun}
              showDate={false}
              lead={
                <span className="flex size-11 shrink-0 flex-col items-center justify-center rounded-2xl bg-surface-muted leading-none">
                  <span className="text-base font-bold tabular-nums">{Number(r.day.slice(8))}</span>
                  <span className="text-[0.65rem] text-muted uppercase">
                    {formatDayShort(r.day).split(' ')[1]}
                  </span>
                </span>
              }
            />
          </li>
        ))}
      </ul>
      {recent.length > 6 && (
        <button
          type="button"
          className="mt-2 min-h-10 text-sm font-semibold text-accent"
          onClick={() => setAll((v) => !v)}
        >
          {all ? 'Mostra meno' : `Mostra tutte (${recent.length})`}
        </button>
      )}
    </Card>
  )
}
