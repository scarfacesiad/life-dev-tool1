import { useEffect, useId, useRef, useState } from 'react'
import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import {
  ArrowDownRight,
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  Flag,
  History,
  LineChart as LineChartIcon,
  Minus,
  Plus,
  Scale,
} from 'lucide-react'
import { Button, Card, CardHeader, IconButton, SegmentedControl } from '@/components/ui'
import { axisProps, gridProps } from '@/components/charts/chartProps'
import { TooltipBox } from '@/components/charts/TooltipBox'
import type { DayKey, WeightEntry } from '@/db/types'
import { cn } from '@/lib/cn'
import {
  addDaysKey,
  formatDate,
  formatDayLong,
  formatTime,
  relativeDayLabel,
  WEEKDAY_LETTER,
  WEEKDAY_SHORT,
  weekdayOf,
} from '@/lib/dates'
import { formatNumber } from '@/lib/numbers'
import { tokenVar } from '@/theme/tokens'
import {
  axisTicks,
  DEFAULT_SPAN,
  estimateArrival,
  formatKg,
  formatKgDiff,
  groupWeights,
  movingAverage,
  pointsInWindow,
  segmentStops,
  shiftEnd,
  stepZoom,
  tickLabel,
  windowOf,
  windowStats,
  windowTitle,
  dayNum,
  type Arrival,
  type DailyWeight,
  type Direction,
  type Grouping,
  type WeightPoint,
  type WeightWindow,
  type WeightZoom,
  type ZoomStep,
} from './stats'

const DIR_COLOR: Record<Direction, string> = {
  down: tokenVar('success'),
  up: tokenVar('danger'),
  flat: tokenVar('text-muted'),
}

const diffClass = (d: number | null | undefined) =>
  d == null || Math.abs(d) < 0.05 ? 'text-muted' : d < 0 ? 'text-success' : 'text-danger'

// ---------- Card principale ----------

/** Card accent: ultima pesata, differenza, kg all'obiettivo, target calorie, "Aggiungi peso". */
export function WeightHeroCard({
  daily,
  goalKg,
  targetKcal,
  today,
  onAdd,
  onGoal,
}: {
  daily: DailyWeight[]
  goalKg: number | null
  targetKcal: number | null
  today: DayKey
  onAdd: () => void
  onGoal: () => void
}) {
  const last = daily[daily.length - 1]
  const prev = daily[daily.length - 2]
  const diff = last && prev ? last.kg - prev.kg : null
  const toGoal = last && goalKg != null ? last.kg - goalKg : null
  const startedAbove = daily.length && goalKg != null ? daily[0].kg >= goalKg : true
  const reached = toGoal != null && (startedAbove ? toGoal <= 0 : toGoal >= 0)
  const byDay = new Map(daily.map((d) => [d.day, d.kg]))
  const week = Array.from({ length: 7 }, (_, i) => {
    const day = addDaysKey(today, i - 6)
    return { day, kg: byDay.get(day) ?? null }
  })

  return (
    <Card variant="accent" className="relative flex flex-col overflow-hidden">
      <div
        className="pointer-events-none absolute -top-16 -right-16 size-48 rounded-full border-[18px] border-white/10"
        aria-hidden
      />
      <div className="text-sm font-medium opacity-85">Peso · ultima pesata</div>
      {!last ? (
        <>
          <h2 className="mt-1 text-2xl leading-tight font-semibold tracking-tight">
            Registra la tua prima pesata
          </h2>
          <p className="mt-2 text-sm opacity-90">
            Il grafico, la media mobile e la data stimata di arrivo partono da qui.
          </p>
        </>
      ) : (
        <>
          <div className="mt-2 flex items-baseline gap-1.5">
            <span className="text-5xl leading-none font-bold tracking-tight tabular-nums">
              {formatNumber(last.kg, last.kg % 1 ? 1 : 0)}
            </span>
            <span className="text-xl font-semibold opacity-90">kg</span>
          </div>
          <p className="mt-2 text-sm opacity-90">
            {relativeDayLabel(last.day, today)} alle {formatTime(last.entry.at)}
            {diff != null && ` · ${formatKgDiff(diff)} dalla precedente`}
          </p>
          <p className="mt-1 flex items-start gap-1.5 text-sm font-medium">
            <Flag className="mt-0.5 size-4 shrink-0" aria-hidden />
            {goalKg == null
              ? 'Nessun peso obiettivo impostato'
              : reached
                ? `Peso obiettivo raggiunto (${formatKg(goalKg)}) 🎉`
                : `Mancano ${formatKg(Math.abs(toGoal!))} all’obiettivo (${formatKg(goalKg)})`}
          </p>
          <ul className="mt-5 grid grid-cols-7 gap-1.5" aria-label="Pesate degli ultimi 7 giorni">
            {week.map(({ day, kg }) => (
              <li
                key={day}
                aria-label={`${formatDayLong(day)}: ${kg != null ? formatKg(kg) : 'nessuna pesata'}`}
                className={cn(
                  'flex min-h-14 flex-col items-center justify-center gap-0.5 rounded-2xl text-xs',
                  kg != null ? 'bg-white font-semibold text-accent' : 'bg-white/12',
                  day === today && kg == null && 'ring-2 ring-white/60',
                )}
              >
                <span className={cn(kg == null && 'opacity-80')}>
                  {WEEKDAY_LETTER[weekdayOf(day)]}
                </span>
                <span className="tabular-nums">{kg != null ? formatNumber(kg, 1) : '·'}</span>
              </li>
            ))}
          </ul>
          {targetKcal != null && (
            <p className="mt-3 rounded-2xl bg-white/12 px-3 py-2 text-sm">
              Target calorie col peso attuale: <b>{formatNumber(targetKcal, 0)} kcal</b>
            </p>
          )}
        </>
      )}
      <div className="mt-auto flex flex-wrap gap-2 pt-5">
        <Button variant="light" icon={<Plus className="size-4" />} onClick={onAdd}>
          Aggiungi peso
        </Button>
        <button
          type="button"
          onClick={onGoal}
          className="min-h-11 rounded-full px-4 text-sm font-medium text-white ring-1 ring-white/40 transition hover:bg-white/10"
        >
          {goalKg == null ? 'Imposta obiettivo' : 'Peso obiettivo'}
        </button>
      </div>
    </Card>
  )
}

// ---------- Grafico ----------

const ZOOMS: Array<{ value: WeightZoom; label: string }> = [
  { value: 'day', label: 'Giorni' },
  { value: 'week', label: 'Settimane' },
  { value: 'month', label: 'Mesi' },
  { value: 'all', label: 'Tutto' },
]

interface Row {
  x: number
  kg?: number
  ma?: number
  point?: WeightPoint
}

function pointTitle(p: WeightPoint, grouping: Grouping) {
  if (grouping === 'day') return formatDayLong(p.key)
  if (grouping === 'week') return `Settimana dal ${formatDate(p.from)}`
  return new Intl.DateTimeFormat('it-IT', { month: 'long', year: 'numeric' }).format(
    new Date(`${p.key}T12:00:00`),
  )
}

/** Dominio Y: le pesate visibili con un po' di margine; il peso obiettivo se non schiaccia la linea. */
function yDomain(values: number[], goalKg: number | null): [number, number] {
  let min = Math.min(...values)
  let max = Math.max(...values)
  const range = Math.max(max - min, 1)
  if (goalKg != null && goalKg >= min - 2 * range && goalKg <= max + 2 * range) {
    min = Math.min(min, goalKg)
    max = Math.max(max, goalKg)
  }
  const pad = Math.max(0.5, (max - min) * 0.12)
  return [Math.floor((min - pad) * 2) / 2, Math.ceil((max + pad) * 2) / 2]
}

/** Grafico del peso: zoom Giorni/Settimane/Mesi/Tutto, frecce, rotella su PC, statistiche sotto. */
export function WeightChartCard({
  daily,
  goalKg,
  today,
  className,
}: {
  daily: DailyWeight[]
  goalKg: number | null
  today: DayKey
  className?: string
}) {
  const [{ zoom, span }, setStep] = useState<ZoomStep>({ zoom: 'day', span: DEFAULT_SPAN.day })
  const [end, setEnd] = useState(today)
  const gradientId = `peso-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`
  const wheelRef = useRef<HTMLDivElement>(null)

  const win: WeightWindow = windowOf(zoom, span, end, daily, today)
  const isCurrent = zoom === 'all' || win.to >= today
  const points = groupWeights(daily, win.grouping)
  const { visible, withEdges } = pointsInWindow(points, win)
  const maPoints = movingAverage(daily).map((m) => ({ ...m, from: m.day, to: m.day }))
  const ma = pointsInWindow(maPoints, win).withEdges
  const maVisible = pointsInWindow(maPoints, win).visible

  const rows = new Map<number, Row>()
  for (const p of withEdges) rows.set(p.x, { x: p.x, kg: p.kg, point: p })
  for (const m of ma) {
    const x = dayNum(m.day)
    rows.set(x, { ...(rows.get(x) ?? { x }), ma: m.kg })
  }
  const data = [...rows.values()].sort((a, b) => a.x - b.x)
  const stops = segmentStops(withEdges)
  const values = [...visible.map((p) => p.kg), ...maVisible.map((m) => m.kg)]
  const domain = values.length ? yDomain(values, goalKg) : null
  const goalOff = goalKg != null && domain != null && (goalKg < domain[0] || goalKg > domain[1])
  const stats = windowStats(daily, win)

  // Rotella / pinch (trackpad) sul grafico, solo con un puntatore preciso (PC).
  useEffect(() => {
    const el = wheelRef.current
    if (!el) return
    let acc = 0
    let last = 0
    const onWheel = (e: WheelEvent) => {
      if (!window.matchMedia('(pointer: fine)').matches) return
      if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) return
      e.preventDefault()
      const now = e.timeStamp
      if (now - last > 400) acc = 0
      last = now
      acc += e.deltaY * (e.ctrlKey ? 4 : 1)
      if (Math.abs(acc) < 60) return
      const dir = acc > 0 ? 1 : -1
      acc = 0
      setStep((cur) => stepZoom(cur, dir))
    }
    el.addEventListener('wheel', onWheel, { passive: false })
    return () => el.removeEventListener('wheel', onWheel)
  }, [])

  const pickZoom = (z: WeightZoom) => setStep({ zoom: z, span: z === 'all' ? 0 : DEFAULT_SPAN[z] })

  return (
    <Card className={className}>
      <CardHeader
        title="Peso"
        subtitle="andamento"
        icon={<LineChartIcon className="size-5 text-fitness" />}
        action={
          <SegmentedControl<WeightZoom>
            size="sm"
            ariaLabel="Zoom del grafico"
            value={zoom}
            onChange={pickZoom}
            options={ZOOMS}
          />
        }
      />

      <div className="mb-3 flex flex-wrap items-center gap-2">
        {zoom === 'all' ? (
          <span className="px-1 text-sm font-semibold first-letter:uppercase">
            {windowTitle(win)}
          </span>
        ) : (
          <div className="flex items-center rounded-full bg-surface-muted p-1">
            <IconButton
              label="Periodo precedente"
              size="sm"
              variant="ghost"
              onClick={() => setEnd(shiftEnd(win, -1))}
            >
              <ChevronLeft className="size-5" />
            </IconButton>
            <span className="min-w-44 px-2 text-center text-sm font-semibold first-letter:uppercase">
              {windowTitle(win)}
            </span>
            <IconButton
              label="Periodo successivo"
              size="sm"
              variant="ghost"
              disabled={isCurrent}
              onClick={() => {
                const next = shiftEnd(win, 1)
                setEnd(next > today ? today : next)
              }}
            >
              <ChevronRight className="size-5" />
            </IconButton>
          </div>
        )}
        {!isCurrent && (
          <button
            type="button"
            onClick={() => setEnd(today)}
            className="min-h-10 rounded-full px-3 text-sm font-medium text-accent"
          >
            Oggi
          </button>
        )}
        <span className="ml-auto hidden text-xs text-muted [@media(pointer:fine)]:inline">
          Rotella sul grafico per lo zoom
        </span>
      </div>

      <div
        ref={wheelRef}
        className="relative h-64"
        role="img"
        aria-label={`Peso: ${windowTitle(win)}${stats.last ? `, ultima pesata ${formatKg(stats.last.kg)}` : ''}`}
      >
        {domain ? (
          <ResponsiveContainer>
            <LineChart data={data} margin={{ top: 12, right: 8, bottom: 0, left: 0 }}>
              <defs>
                {stops && (
                  <linearGradient id={gradientId} x1="0" y1="0" x2="1" y2="0">
                    {stops.map((s, i) => (
                      <stop key={i} offset={s.offset} style={{ stopColor: DIR_COLOR[s.dir] }} />
                    ))}
                  </linearGradient>
                )}
              </defs>
              <CartesianGrid {...gridProps} />
              <XAxis
                dataKey="x"
                type="number"
                {...axisProps}
                domain={[dayNum(win.from) - 0.5, dayNum(win.to) + 0.5]}
                allowDataOverflow
                ticks={axisTicks(win)}
                tickFormatter={(x: number) => tickLabel(x, win.grouping)}
              />
              <YAxis
                {...axisProps}
                width={44}
                domain={domain}
                allowDataOverflow
                tickFormatter={(v: number) => formatNumber(v, v % 1 ? 1 : 0)}
              />
              <Tooltip
                cursor={{ stroke: tokenVar('border'), strokeWidth: 1 }}
                content={({ active, payload }) => {
                  if (!active || !payload?.length) return null
                  const row = payload[0].payload as Row
                  if (row.point) {
                    const p = row.point
                    const r: Array<[string, string]> = [
                      [win.grouping === 'day' ? 'Peso' : 'Media', formatKg(p.kg, 2)],
                      [
                        'Differenza',
                        p.diff == null
                          ? 'prima pesata'
                          : formatKgDiff(p.diff, win.grouping === 'day' ? 1 : 2),
                      ],
                    ]
                    if (win.grouping !== 'day') r.push(['Pesate', String(p.count)])
                    if (row.ma != null) r.push(['Media 7 gg', formatKg(row.ma, 2)])
                    return <TooltipBox title={pointTitle(p, win.grouping)} rows={r} />
                  }
                  if (row.ma == null) return null
                  return (
                    <TooltipBox
                      title={formatDayLong(new Date(row.x * 86_400_000).toISOString().slice(0, 10))}
                      rows={[['Media 7 gg', formatKg(row.ma, 2)]]}
                    />
                  )
                }}
              />
              {goalKg != null && !goalOff && (
                <ReferenceLine
                  y={goalKg}
                  stroke={tokenVar('text-muted')}
                  strokeDasharray="5 5"
                  label={{
                    value: `Obiettivo ${formatKg(goalKg)}`,
                    position: 'insideBottomRight',
                    fill: tokenVar('text-muted'),
                    fontSize: 11,
                  }}
                />
              )}
              <Line
                dataKey="ma"
                type="monotone"
                stroke={tokenVar('text-muted')}
                strokeOpacity={0.55}
                strokeWidth={1.5}
                dot={false}
                activeDot={false}
                connectNulls
                isAnimationActive={false}
              />
              <Line
                dataKey="kg"
                type="linear"
                stroke={stops ? `url(#${gradientId})` : DIR_COLOR.flat}
                strokeWidth={2.5}
                connectNulls
                dot={
                  visible.length <= 45
                    ? {
                        r: 3,
                        fill: tokenVar('surface'),
                        stroke: tokenVar('text'),
                        strokeWidth: 1.5,
                      }
                    : false
                }
                activeDot={{ r: 5, fill: tokenVar('text'), stroke: tokenVar('surface') }}
                isAnimationActive={false}
              />
            </LineChart>
          </ResponsiveContainer>
        ) : (
          <div className="flex h-full items-center justify-center rounded-2xl bg-surface-muted text-sm text-muted">
            Nessuna pesata in questo periodo
          </div>
        )}
      </div>

      <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted" aria-label="Legenda">
        <li className="flex items-center gap-1.5">
          <span className="h-1 w-4 rounded-full" style={{ background: DIR_COLOR.down }} />
          scende
          <span className="ml-1 h-1 w-4 rounded-full" style={{ background: DIR_COLOR.up }} />
          sale
        </li>
        <li className="flex items-center gap-1.5">
          <span className="h-0.5 w-4 rounded-full bg-muted opacity-60" />
          media mobile 7 giorni
        </li>
        {goalKg != null && (
          <li className="flex items-center gap-1.5">
            <span className="w-4 border-t-2 border-dashed border-muted" />
            {goalOff ? `obiettivo ${formatKg(goalKg)} (fuori scala)` : 'obiettivo'}
          </li>
        )}
      </ul>

      <WeightStats daily={daily} goalKg={goalKg} today={today} win={win} />
    </Card>
  )
}

function Tile({
  label,
  value,
  sub,
  tone,
}: {
  label: string
  value: React.ReactNode
  sub: React.ReactNode
  tone?: string
}) {
  return (
    <Card variant="muted" className="p-4">
      <div className="text-sm opacity-60">{label}</div>
      <div
        className={cn('mt-1 text-xl leading-none font-bold whitespace-nowrap tabular-nums', tone)}
      >
        {value}
      </div>
      <div className="mt-1 text-xs opacity-60">{sub}</div>
    </Card>
  )
}

const DiffIcon = ({ d }: { d: number | null }) => {
  if (d == null || Math.abs(d) < 0.05) return <Minus className="size-4" aria-hidden />
  return d < 0 ? (
    <ArrowDownRight className="size-4" aria-hidden />
  ) : (
    <ArrowUpRight className="size-4" aria-hidden />
  )
}

function arrivalText(a: Arrival): { value: string; sub: string } {
  switch (a.kind) {
    case 'noGoal':
      return { value: '—', sub: 'imposta un peso obiettivo' }
    case 'reached':
      return { value: 'Raggiunto', sub: 'mantieni il peso 🎉' }
    case 'needData':
      return { value: '—', sub: 'servono 3 pesate in 1 settimana' }
    case 'away':
      return { value: '—', sub: `trend ${formatKgDiff(a.weeklyKg, 2)}/sett.: non ti avvicini` }
    case 'far':
      return { value: 'Oltre 5 anni', sub: `trend ${formatKgDiff(a.weeklyKg, 2)}/sett.` }
    case 'date':
      return { value: formatDate(a.day), sub: `trend ${formatKgDiff(a.weeklyKg, 2)}/sett.` }
  }
}

/** Le statistiche sotto il grafico. */
function WeightStats({
  daily,
  goalKg,
  today,
  win,
}: {
  daily: DailyWeight[]
  goalKg: number | null
  today: DayKey
  win: WeightWindow
}) {
  const s = windowStats(daily, win)
  const first = daily[0]
  const last = daily[daily.length - 1]
  const sinceStart = first && last && first !== last ? last.kg - first.kg : null
  const toGoal = last && goalKg != null ? goalKg - last.kg : null
  const arrival = arrivalText(estimateArrival(daily, goalKg, today))

  return (
    <div className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
      <Tile
        label="Nel periodo"
        tone={diffClass(s.change)}
        value={
          <span className="flex items-center gap-0.5">
            {s.change == null ? '—' : formatKgDiff(s.change)}
            <DiffIcon d={s.change} />
          </span>
        }
        sub={
          s.first && s.last && s.first !== s.last
            ? `${formatNumber(s.first.kg, 1)} → ${formatNumber(s.last.kg, 1)} kg`
            : 'servono 2 pesate'
        }
      />
      <Tile
        label="A settimana"
        tone={diffClass(s.weeklyChange)}
        value={s.weeklyChange == null ? '—' : formatKgDiff(s.weeklyChange, 2)}
        sub="in media nel periodo"
      />
      <Tile
        label="Dall’inizio"
        tone={diffClass(sinceStart)}
        value={sinceStart == null ? '—' : formatKgDiff(sinceStart)}
        sub={first ? `dal ${formatDate(first.day)}` : 'nessuna pesata'}
      />
      <Tile
        label="All’obiettivo"
        value={
          toGoal == null
            ? '—'
            : arrival.value === 'Raggiunto'
              ? arrival.value
              : formatKg(Math.abs(toGoal))
        }
        sub={
          toGoal == null || arrival.value === 'Raggiunto' ? (
            arrival.sub
          ) : (
            <>
              {toGoal < 0 ? 'da perdere' : 'da prendere'} · arrivo{' '}
              <b className="font-semibold">{arrival.value}</b>
              <span className="block">{arrival.sub}</span>
            </>
          )
        }
      />
    </div>
  )
}

// ---------- Elenco delle pesate ----------

export function WeightListCard({
  entries,
  daily,
  onOpen,
}: {
  entries: WeightEntry[]
  daily: DailyWeight[]
  onOpen: (e: WeightEntry) => void
}) {
  const [all, setAll] = useState(false)
  const effective = new Map(daily.map((d, i) => [d.entry.id, i]))
  const sorted = [...entries].sort((a, b) => b.at.localeCompare(a.at))
  const list = all ? sorted : sorted.slice(0, 9)

  return (
    <Card className="col-span-full">
      <CardHeader title="Pesate" icon={<History className="size-5 text-fitness" />} />
      {sorted.length === 0 ? (
        <p className="flex items-center gap-2 text-sm text-muted">
          <Scale className="size-4" /> Ancora nessuna pesata.
        </p>
      ) : (
        <ul className="grid gap-x-4 gap-y-1 md:grid-cols-2 xl:grid-cols-3">
          {list.map((e) => {
            const i = effective.get(e.id)
            const counts = i != null
            const diff = counts && i > 0 ? e.kg - daily[i - 1].kg : null
            return (
              <li key={e.id}>
                <button
                  type="button"
                  onClick={() => onOpen(e)}
                  className={cn(
                    'flex min-h-12 w-full items-center gap-3 rounded-2xl px-3 py-2 text-left transition hover:bg-surface-muted',
                    !counts && 'opacity-60',
                  )}
                >
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium first-letter:uppercase">
                      {WEEKDAY_SHORT[weekdayOf(e.day)]} {formatDate(e.day)}
                    </span>
                    <span className="block truncate text-xs text-muted">
                      {formatTime(e.at)}
                      {!counts && ' · non conta: vale l’ultima del giorno'}
                    </span>
                  </span>
                  {diff != null && (
                    <span className={cn('text-xs font-medium tabular-nums', diffClass(diff))}>
                      {formatKgDiff(diff)}
                    </span>
                  )}
                  <span className="w-20 text-right font-semibold tabular-nums">
                    {formatKg(e.kg, 2)}
                  </span>
                </button>
              </li>
            )
          })}
        </ul>
      )}
      {sorted.length > 9 && (
        <Button variant="ghost" size="sm" className="mt-2" onClick={() => setAll((v) => !v)}>
          {all ? 'Mostra meno' : `Mostra tutte (${sorted.length})`}
        </Button>
      )}
    </Card>
  )
}
