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
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { Card, CardHeader, IconButton, MonthNavigator, SegmentedControl } from '@/components/ui'
import { axisProps, gridProps } from '@/components/charts/chartProps'
import { TooltipBox } from '@/components/charts/TooltipBox'
import { repos } from '@/db/repo'
import type { Checkin, CheckinQuestion, DayKey } from '@/db/types'
import { cn } from '@/lib/cn'
import {
  formatDate,
  formatDayLong,
  formatDayShort,
  formatMonth,
  monthOfDay,
  WEEKDAY_SHORT,
  weekdayOf,
} from '@/lib/dates'
import { formatNumber } from '@/lib/numbers'
import { useCheckins } from './api'
import { formatAnswer } from './logic'
import {
  averagesByQuestion,
  bestWorstWeekday,
  type ChartPeriod,
  chartRows,
  doneOnly,
  heatmapCells,
  isNumericQuestion,
  periodRange,
  shortLabel,
  shiftAnchor,
} from './stats'

const SERIES_SLOTS = 5
const seriesColor = (i: number) => `var(--ul-series-${i + 1})`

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

const PERIODS = [
  { value: 'week' as const, label: 'Settimana' },
  { value: 'month' as const, label: 'Mese' },
  { value: 'quarter' as const, label: '3 mesi' },
]

function periodLabel(period: ChartPeriod, from: DayKey, to: DayKey) {
  if (period === 'week') return `${formatDayShort(from)} – ${formatDayShort(to)}`
  if (period === 'month') return formatMonth(monthOfDay(from))
  return `${formatMonth(monthOfDay(from)).split(' ')[0]} – ${formatMonth(monthOfDay(to))}`
}

/** Domande del grafico: numeriche attive, colore fisso per posizione (segue la domanda, non la visibilità). */
function useSeries(questions: CheckinQuestion[]) {
  return useMemo(
    () =>
      questions
        .filter(isNumericQuestion)
        .slice(0, SERIES_SLOTS)
        .map((q, i) => ({ q, color: seriesColor(i) })),
    [questions],
  )
}

/** Andamento + medie del periodo. Il tap su un giorno apre le risposte. */
export function CheckinTrend({
  today,
  questions,
  onOpen,
}: {
  today: DayKey
  questions: CheckinQuestion[]
  onOpen: (c: Checkin) => void
}) {
  const [period, setPeriod] = useState<ChartPeriod>('week')
  const [anchor, setAnchor] = useState(today)
  const { from, to } = periodRange(period, anchor)
  const raw = useCheckins(from, to)
  const checkins = useMemo(() => doneOnly(raw), [raw])
  const series = useSeries(questions)
  const visible = series.filter((s) => s.q.inChart)
  const rows = useMemo(
    () => chartRows(checkins, questions, from, to),
    [checkins, questions, from, to],
  )
  const avgs = useMemo(() => averagesByQuestion(checkins, questions), [checkins, questions])
  const byDay = useMemo(() => new Map(checkins.map((c) => [c.day, c])), [checkins])
  const canNext = to < today
  const main = questions.find((q) => q.builtinKey === 'giornata') ?? series[0]?.q
  const bw = bestWorstWeekday(checkins, main)
  const daysInPeriod = rows.filter((r) => r.day <= today).length

  const toggle = (q: CheckinQuestion) =>
    void repos.checkinQuestions.update(q.id, { inChart: !q.inChart })

  const tick = (d: DayKey) =>
    period === 'week' ? `${WEEKDAY_SHORT[weekdayOf(d)]} ${Number(d.slice(8))}` : formatDayShort(d)

  return (
    <div className="grid gap-4 lg:grid-cols-[1.6fr_1fr] lg:gap-6">
      <Card>
        <CardHeader
          title="Andamento"
          subtitle="Punteggi su scala 1–10 · tocca un giorno per le risposte"
        />
        <div className="mb-4 flex flex-wrap items-center gap-2">
          <SegmentedControl
            size="sm"
            ariaLabel="Periodo"
            options={PERIODS}
            value={period}
            onChange={(p) => {
              setPeriod(p)
              setAnchor(today)
            }}
          />
          <div className="ml-auto flex items-center gap-1">
            <IconButton
              label="Periodo precedente"
              size="sm"
              variant="ghost"
              onClick={() => setAnchor(shiftAnchor(period, anchor, -1))}
            >
              <ChevronLeft className="size-5" />
            </IconButton>
            <span className="min-w-28 text-center text-sm font-semibold first-letter:uppercase">
              {periodLabel(period, from, to)}
            </span>
            <IconButton
              label="Periodo successivo"
              size="sm"
              variant="ghost"
              disabled={!canNext}
              onClick={() => {
                const next = shiftAnchor(period, anchor, 1)
                setAnchor(next > today ? today : next)
              }}
            >
              <ChevronRight className="size-5" />
            </IconButton>
          </div>
        </div>

        <div className="mb-3 flex flex-wrap gap-2" role="group" aria-label="Linee del grafico">
          {series.map(({ q, color }) => (
            <button
              key={q.id}
              type="button"
              aria-pressed={q.inChart}
              onClick={() => toggle(q)}
              className={cn(
                'touch-target flex items-center gap-2 rounded-full border px-3 py-1.5 text-sm transition',
                q.inChart
                  ? 'border-border bg-surface'
                  : 'border-dashed border-border text-muted opacity-60',
              )}
            >
              <span
                className="size-2.5 rounded-full"
                style={{
                  background: q.inChart ? color : 'transparent',
                  boxShadow: `inset 0 0 0 2px ${color}`,
                }}
              />
              <span className="font-medium">{shortLabel(q)}</span>
              {avgs[q.id] != null && (
                <span className="text-muted tabular-nums">{formatNumber(avgs[q.id]!)}</span>
              )}
            </button>
          ))}
        </div>

        <div className="h-64 md:h-72">
          {checkins.length === 0 ? (
            <div className="flex h-full items-center justify-center rounded-2xl bg-surface-muted text-sm text-muted">
              Nessun check-in in questo periodo
            </div>
          ) : (
            <ResponsiveContainer>
              <LineChart
                data={rows}
                margin={{ top: 8, right: 8, bottom: 0, left: -24 }}
                onClick={(state) => {
                  const idx = Number(state?.activeTooltipIndex)
                  const row = Number.isInteger(idx) ? rows[idx] : undefined
                  const c = row && byDay.get(row.day)
                  if (c) onOpen(c)
                }}
                style={{ cursor: 'pointer' }}
              >
                <CartesianGrid {...gridProps} />
                <XAxis
                  dataKey="day"
                  {...axisProps}
                  tickFormatter={tick}
                  interval={period === 'week' ? 0 : 'preserveStartEnd'}
                  minTickGap={period === 'week' ? 0 : 24}
                />
                <YAxis {...axisProps} domain={[1, 10]} ticks={[1, 4, 7, 10]} />
                <Tooltip
                  cursor={{ stroke: 'var(--ul-text-muted)', strokeDasharray: '3 3' }}
                  content={({ active, label }) => {
                    if (!active || !label) return null
                    const c = byDay.get(String(label))
                    return (
                      <TooltipBox
                        title={formatDayLong(String(label))}
                        rows={
                          c
                            ? visible.map(({ q }) => [
                                shortLabel(q),
                                formatAnswer(q.type, c.answers[q.id]),
                              ])
                            : [['', 'Nessun check-in']]
                        }
                      />
                    )
                  }}
                />
                {visible.map(({ q, color }) => (
                  <Line
                    key={q.id}
                    type="linear"
                    dataKey={q.id}
                    name={shortLabel(q)}
                    stroke={color}
                    strokeWidth={2}
                    connectNulls
                    dot={
                      period === 'quarter'
                        ? false
                        : { r: 4, fill: color, stroke: 'var(--ul-surface)', strokeWidth: 2 }
                    }
                    activeDot={{ r: 6, stroke: 'var(--ul-surface)', strokeWidth: 2 }}
                    animationDuration={350}
                  />
                ))}
              </LineChart>
            </ResponsiveContainer>
          )}
        </div>
      </Card>

      <Card>
        <CardHeader
          title="Medie del periodo"
          subtitle={`${checkins.length} check-in su ${daysInPeriod} giorni`}
        />
        <ul className="flex flex-col gap-3">
          {series.map(({ q, color }) => {
            const v = avgs[q.id]
            return (
              <li key={q.id}>
                <div className="flex items-baseline justify-between text-sm">
                  <span className="font-medium">{shortLabel(q)}</span>
                  <span className="font-semibold tabular-nums">
                    {v == null ? '—' : formatNumber(v)}
                    <span className="font-normal text-muted">/10</span>
                  </span>
                </div>
                <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-surface-muted">
                  <div
                    className="h-full rounded-full"
                    style={{ width: `${v == null ? 0 : (v / 10) * 100}%`, background: color }}
                  />
                </div>
              </li>
            )
          })}
        </ul>
        <div className="mt-5 grid grid-cols-2 gap-3 border-t border-border pt-4">
          <div>
            <div className="text-sm text-muted">Giorno migliore</div>
            <div className="mt-0.5 font-semibold">{bw ? WEEKDAY_LONG[bw.best.weekday] : '—'}</div>
            {bw && (
              <div className="text-xs text-muted tabular-nums">{formatNumber(bw.best.avg)}/10</div>
            )}
          </div>
          <div>
            <div className="text-sm text-muted">Giorno peggiore</div>
            <div className="mt-0.5 font-semibold">{bw ? WEEKDAY_LONG[bw.worst.weekday] : '—'}</div>
            {bw && (
              <div className="text-xs text-muted tabular-nums">{formatNumber(bw.worst.avg)}/10</div>
            )}
          </div>
        </div>
        {main && (
          <p className="mt-3 text-xs text-muted">
            In base a “{shortLabel(main)}”. Le scale 1–5 diventano 1–10 (1 → 1, 5 → 10).
          </p>
        )}
      </Card>
    </div>
  )
}

/** Intensità del colore della heatmap: 1 → chiaro, 10 → pieno. */
const heatShare = (score: number) => Math.round(18 + ((score - 1) / 9) * 82)

/** Calendario mensile colorato con il punteggio della giornata. */
export function CheckinHeatmap({
  today,
  questions,
  onOpen,
}: {
  today: DayKey
  questions: CheckinQuestion[]
  onOpen: (c: Checkin) => void
}) {
  const current = monthOfDay(today)
  const [month, setMonth] = useState(current)
  const from = `${month}-01`
  const raw = useCheckins(from, `${month}-31`)
  const checkins = useMemo(() => doneOnly(raw), [raw])
  const q = questions.find((x) => x.builtinKey === 'giornata') ?? questions.find(isNumericQuestion)
  const cells = heatmapCells(month, checkins, q)

  return (
    <Card>
      <CardHeader
        title="Calendario"
        subtitle={q ? `Colore in base a “${shortLabel(q)}”` : undefined}
      />
      <MonthNavigator
        className="mb-4"
        month={month}
        current={current}
        onChange={(m) => m <= current && setMonth(m)}
      />
      <div className="mx-auto max-w-md">
        <div className="mb-1.5 grid grid-cols-7 gap-1.5 text-center text-xs text-muted">
          {['L', 'M', 'M', 'G', 'V', 'S', 'D'].map((l, i) => (
            <span key={i}>{l}</span>
          ))}
        </div>
        <div className="grid grid-cols-7 gap-1.5">
          {cells.map((cell, i) => {
            if (!cell) return <span key={`e${i}`} />
            const { day, score, checkin } = cell
            const share = score == null ? 0 : heatShare(score)
            const future = day > today
            return (
              <button
                key={day}
                type="button"
                disabled={!checkin}
                onClick={() => checkin && onOpen(checkin)}
                title={
                  checkin
                    ? `${formatDate(day)}${score != null ? ` · ${formatNumber(score)}/10` : ''}`
                    : formatDate(day)
                }
                className={cn(
                  'flex aspect-square items-center justify-center rounded-xl text-xs font-medium tabular-nums transition',
                  checkin ? 'hover:ring-2 hover:ring-checkin/40' : 'cursor-default',
                  !checkin && 'bg-surface-muted text-muted',
                  future && 'opacity-40',
                  day === today && 'ring-2 ring-text/30',
                  share > 55 ? 'text-white' : 'text-text',
                )}
                style={
                  checkin
                    ? {
                        background:
                          score == null
                            ? 'var(--ul-surface-muted)'
                            : `color-mix(in srgb, var(--ul-checkin) ${share}%, var(--ul-surface-muted))`,
                      }
                    : undefined
                }
              >
                {Number(day.slice(8))}
              </button>
            )
          })}
        </div>
        <div className="mt-4 flex items-center gap-2 text-xs text-muted">
          <span>1</span>
          <span
            className="h-2 flex-1 rounded-full"
            style={{
              background: `linear-gradient(to right, color-mix(in srgb, var(--ul-checkin) ${heatShare(1)}%, var(--ul-surface-muted)), var(--ul-checkin))`,
            }}
          />
          <span>10</span>
          <span className="ml-2 inline-block size-3 rounded bg-surface-muted" />
          <span>nessun check-in</span>
        </div>
      </div>
    </Card>
  )
}
