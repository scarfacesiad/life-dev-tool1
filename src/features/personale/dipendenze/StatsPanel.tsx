import { useMemo, useState } from 'react'
import { Bar, BarChart, CartesianGrid, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { ArrowDownRight, ArrowUpRight, Flame, Minus, Trophy } from 'lucide-react'
import { Card, CardHeader, SegmentedControl, Stat } from '@/components/ui'
import { axisProps, barCursor, gridProps } from '@/components/charts/chartProps'
import { TooltipBox } from '@/components/charts/TooltipBox'
import { db } from '@/db/db'
import { useLive } from '@/db/hooks'
import type { Addiction, AddictionEvent } from '@/db/types'
import { cn } from '@/lib/cn'
import { formatDayLong, formatDayShort, WEEKDAY_LETTER, weekdayOf } from '@/lib/dates'
import { formatNumber } from '@/lib/numbers'
import { tokenVar } from '@/theme/tokens'
import { formatAmount } from './api'
import {
  bestStreak,
  dailyAverage,
  dailySeries,
  firstTrackedDay,
  streakUnderLimit,
  totalsByDay,
  weekComparison,
} from './stats'

type Period = '7' | '30'

export function StatsPanel({ addictions, today }: { addictions: Addiction[]; today: string }) {
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [period, setPeriod] = useState<Period>('7')
  const addiction = addictions.find((a) => a.id === selectedId) ?? addictions[0]

  const events = useLive(
    () => (addiction ? db.addictionEvents.where('addictionId').equals(addiction.id).toArray() : []),
    [addiction?.id],
    [] as AddictionEvent[],
  )

  const stats = useMemo(() => {
    if (!addiction) return null
    const totals = totalsByDay(events)
    const first = firstTrackedDay(addiction, totals)
    const series = dailySeries(totals, today, Number(period))
    return {
      series,
      avg: dailyAverage(series, first),
      cmp: weekComparison(totals, today),
      streak: streakUnderLimit(totals, addiction.dailyLimit, today, first),
      best: bestStreak(totals, addiction.dailyLimit, today, first),
    }
  }, [addiction, events, today, period])

  if (!addiction || !stats) return null
  const fmt = (n: number) => formatAmount(addiction, Math.round(n))
  const isTime = addiction.kind === 'time'
  const change = stats.cmp.change

  return (
    <Card className="mt-8">
      <CardHeader
        title="Statistiche"
        subtitle="Andamento, media e giorni sotto il limite"
        action={
          <SegmentedControl<Period>
            size="sm"
            value={period}
            onChange={setPeriod}
            ariaLabel="Periodo"
            options={[
              { value: '7', label: '7 giorni' },
              { value: '30', label: '30 giorni' },
            ]}
          />
        }
      />
      <div className="-mx-1 mb-4 flex gap-2 overflow-x-auto px-1 pb-1">
        {addictions.map((a) => (
          <button
            key={a.id}
            type="button"
            aria-pressed={a.id === addiction.id}
            onClick={() => setSelectedId(a.id)}
            className="touch-target flex min-h-10 shrink-0 items-center gap-2 rounded-full bg-surface-muted px-3.5 text-sm font-medium transition aria-pressed:bg-surface-strong aria-pressed:text-on-strong"
          >
            <span aria-hidden>{a.emoji}</span>
            {a.name}
          </button>
        ))}
      </div>

      <div className="h-52" role="img" aria-label={`${addiction.name}: grafico a barre degli ultimi ${period} giorni`}>
        <ResponsiveContainer>
          <BarChart data={stats.series} margin={{ top: 8, right: 4, bottom: 0, left: -18 }} barCategoryGap={period === '7' ? '35%' : '20%'}>
            <CartesianGrid {...gridProps} />
            <XAxis
              dataKey="day"
              {...axisProps}
              interval={period === '7' ? 0 : 4}
              tickFormatter={(d: string) => (period === '7' ? WEEKDAY_LETTER[weekdayOf(d)] : formatDayShort(d))}
            />
            <YAxis
              {...axisProps}
              allowDecimals={false}
              width={isTime ? 48 : 40}
              tickFormatter={(v: number) => (isTime ? `${Math.round(v / 60)}h` : String(v))}
            />
            <Tooltip
              cursor={barCursor}
              content={({ active, payload }) =>
                active && payload?.length ? (
                  <TooltipBox
                    title={formatDayLong(payload[0].payload.day)}
                    rows={[
                      ['Totale', fmt(payload[0].payload.total)],
                      ...(addiction.dailyLimit != null
                        ? ([['Limite', fmt(addiction.dailyLimit)]] as Array<[string, string]>)
                        : []),
                    ]}
                  />
                ) : null
              }
            />
            {addiction.dailyLimit != null && (
              <ReferenceLine
                y={addiction.dailyLimit}
                stroke={tokenVar('danger')}
                strokeDasharray="4 4"
                label={{ value: 'Limite', position: 'insideTopRight', fill: tokenVar('text-muted'), fontSize: 11 }}
              />
            )}
            <Bar dataKey="total" fill={addiction.color} radius={[4, 4, 0, 0]} maxBarSize={28} animationDuration={350} />
          </BarChart>
        </ResponsiveContainer>
      </div>

      <div className="mt-5 grid grid-cols-2 gap-3 md:grid-cols-4">
        <Card variant="muted" className="p-4">
          <Stat label="Media al giorno" value={isTime ? fmt(stats.avg) : formatNumber(stats.avg, 1)} hint={`ultimi ${period} giorni`} />
        </Card>
        <Card variant="muted" className="p-4">
          <div className="text-sm opacity-60">Ultimi 7 gg</div>
          <div className="mt-1 flex items-center gap-1 text-2xl leading-none font-bold">
            {change == null ? (
              <>
                <Minus className="size-5 text-muted" aria-hidden />
                <span>—</span>
              </>
            ) : (
              <>
                {change > 0 ? (
                  <ArrowUpRight className="size-6 text-danger" aria-hidden />
                ) : change < 0 ? (
                  <ArrowDownRight className="size-6 text-success" aria-hidden />
                ) : (
                  <Minus className="size-5 text-muted" aria-hidden />
                )}
                <span className="tabular-nums">{formatNumber(Math.abs(change), 0)}%</span>
              </>
            )}
          </div>
          <div className={cn('mt-1 text-xs', change != null && change > 0 ? 'text-danger' : change != null && change < 0 ? 'text-success' : 'text-muted')}>
            {change == null
              ? 'nessun dato la settimana prima'
              : change > 0
                ? `in aumento (${fmt(stats.cmp.current)} vs ${fmt(stats.cmp.previous)})`
                : change < 0
                  ? `in calo (${fmt(stats.cmp.current)} vs ${fmt(stats.cmp.previous)})`
                  : 'stabile'}
          </div>
        </Card>
        <Card variant="muted" className="p-4">
          <div className="flex items-center gap-1.5 text-sm opacity-60">
            <Flame className="size-4" aria-hidden /> Streak
          </div>
          <div className="mt-1 text-2xl leading-none font-bold tabular-nums">
            {stats.streak} <span className="text-base font-semibold">{stats.streak === 1 ? 'giorno' : 'giorni'}</span>
          </div>
          <div className="mt-1 text-xs opacity-60">{addiction.dailyLimit != null ? 'sotto il limite' : 'a zero'}</div>
        </Card>
        <Card variant="muted" className="p-4">
          <div className="flex items-center gap-1.5 text-sm opacity-60">
            <Trophy className="size-4" aria-hidden /> Record
          </div>
          <div className="mt-1 text-2xl leading-none font-bold tabular-nums">
            {stats.best} <span className="text-base font-semibold">{stats.best === 1 ? 'giorno' : 'giorni'}</span>
          </div>
          <div className="mt-1 text-xs opacity-60">streak più lunga</div>
        </Card>
      </div>
    </Card>
  )
}
