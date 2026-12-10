import { useMemo } from 'react'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { AlertTriangle, PieChart as PieIcon } from 'lucide-react'
import { Card, CardHeader, EmptyState, Stat } from '@/components/ui'
import { axisProps, barCursor, gridProps } from '@/components/charts/chartProps'
import { TooltipBox } from '@/components/charts/TooltipBox'
import type { MoneyCategory, MonthKey } from '@/db/types'
import { addMonthsKey, formatMonth, monthOfDay, parseMonth } from '@/lib/dates'
import { formatEuro, formatEuroShort } from '@/lib/money'
import { formatNumber } from '@/lib/numbers'
import { cn } from '@/lib/cn'
import { tokenVar } from '@/theme/tokens'
import { format } from 'date-fns'
import { it } from 'date-fns/locale'
import { totals, useMoneyCategories, useMonthTransactions, useTransactionsBetween } from './api'
import { byCategory, incomeSplit, monthsSeries, type CategoryAmount } from './stats'
import { MoneyGoalsCard } from './MoneyGoals'

const pct = (part: number, whole: number) =>
  whole > 0 ? `${formatNumber((part / whole) * 100, 0)}%` : '—'
const MAX_SLICES = 6

interface Slice {
  key: string
  name: string
  emoji: string
  color: string
  amount: number
}

/** Le prime categorie hanno il loro colore; il resto confluisce in "Altre". */
function toSlices(list: CategoryAmount[], categories: MoneyCategory[]): Slice[] {
  const named = list.slice(0, MAX_SLICES).map((c) => {
    const cat = categories.find((x) => x.id === c.categoryId)
    return {
      key: c.categoryId,
      name: cat?.name ?? 'Senza categoria',
      emoji: cat?.emoji ?? '•',
      color: cat?.color ?? '#9E9E9E',
      amount: c.amount,
    }
  })
  const rest = list.slice(MAX_SLICES).reduce((s, c) => s + c.amount, 0)
  if (rest > 0)
    named.push({
      key: 'other',
      name: 'Altre categorie',
      emoji: '…',
      color: tokenVar('text-muted'),
      amount: rest,
    })
  return named
}

export function OverviewTab({ month, today }: { month: MonthKey; today: string }) {
  const list = useMonthTransactions(month)
  const categories = useMoneyCategories(true)
  const t = totals(list)
  const split = incomeSplit(t.income, t.expense)
  const expenseSlices = useMemo(
    () => toSlices(byCategory(list, 'expense'), categories),
    [list, categories],
  )
  const incomeSlices = useMemo(
    () => toSlices(byCategory(list, 'income'), categories),
    [list, categories],
  )

  const sixFrom = `${addMonthsKey(month, -5)}-01`
  const sixList = useTransactionsBetween(sixFrom, `${month}-31`)
  const series = useMemo(() => monthsSeries(sixList, month, 6), [sixList, month])
  const isCurrent = month === monthOfDay(today)

  return (
    <div className="grid gap-5 lg:grid-cols-2">
      <MainPieCard
        income={t.income}
        expense={t.expense}
        split={split}
        isCurrent={isCurrent}
        month={month}
      />

      <MoneyGoalsCard month={month} isCurrent={isCurrent} income={t.income} expense={t.expense} />

      <Card>
        <CardHeader title="Uscite per categoria" subtitle={formatEuro(t.expense)} />
        {expenseSlices.length ? (
          <DonutWithLegend slices={expenseSlices} total={t.expense} label="Uscite" />
        ) : (
          <p className="py-8 text-center text-sm text-muted">
            Nessuna uscita in {formatMonth(month)}.
          </p>
        )}
      </Card>

      <Card>
        <CardHeader title="Entrate per fonte" subtitle="Da dove arrivano i soldi" />
        {incomeSlices.length ? (
          <ul className="grid gap-3.5">
            {incomeSlices.map((s) => (
              <li key={s.key}>
                <div className="mb-1.5 flex items-baseline justify-between gap-3 text-sm">
                  <span className="truncate font-medium">
                    <span aria-hidden>{s.emoji}</span> {s.name}
                  </span>
                  <span className="shrink-0 tabular-nums">
                    <b>{formatEuro(s.amount)}</b>{' '}
                    <span className="text-muted">· {pct(s.amount, t.income)}</span>
                  </span>
                </div>
                <div className="h-2.5 overflow-hidden rounded-full bg-surface-muted">
                  <div
                    className="h-full rounded-full"
                    style={{
                      width: `${(s.amount / incomeSlices[0].amount) * 100}%`,
                      background: s.color,
                    }}
                  />
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <p className="py-8 text-center text-sm text-muted">
            Nessuna entrata in {formatMonth(month)}.
          </p>
        )}
      </Card>

      <Card>
        <CardHeader title="Entrate e uscite, ultimi 6 mesi" />
        <div className="mb-3 flex gap-4 text-xs text-muted">
          <LegendDot color={tokenVar('success')} label="Entrate" />
          <LegendDot color={tokenVar('danger')} label="Uscite" />
        </div>
        <div
          className="h-56"
          role="img"
          aria-label="Grafico a barre di entrate e uscite degli ultimi 6 mesi"
        >
          <ResponsiveContainer>
            <BarChart
              data={series}
              margin={{ top: 4, right: 4, bottom: 0, left: 0 }}
              barGap={2}
              barCategoryGap="28%"
            >
              <CartesianGrid {...gridProps} />
              <XAxis
                dataKey="month"
                {...axisProps}
                tickFormatter={(m: string) => format(parseMonth(m), 'MMM', { locale: it })}
              />
              <YAxis
                {...axisProps}
                width={56}
                tickFormatter={(v: number) => formatEuroShort(v)}
                allowDecimals={false}
              />
              <Tooltip
                cursor={barCursor}
                content={({ active, payload }) => {
                  if (!active || !payload?.length) return null
                  const r = payload[0].payload as (typeof series)[number]
                  return (
                    <TooltipBox
                      title={formatMonth(r.month)}
                      rows={[
                        ['Entrate', formatEuro(r.income)],
                        ['Uscite', formatEuro(r.expense)],
                        ['Rimanenza', formatEuro(r.income - r.expense)],
                      ]}
                    />
                  )
                }}
              />
              <Bar
                dataKey="income"
                name="Entrate"
                fill={tokenVar('success')}
                radius={[4, 4, 0, 0]}
                maxBarSize={22}
                animationDuration={350}
              />
              <Bar
                dataKey="expense"
                name="Uscite"
                fill={tokenVar('danger')}
                radius={[4, 4, 0, 0]}
                maxBarSize={22}
                animationDuration={350}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </Card>
    </div>
  )
}

function MainPieCard({
  income,
  expense,
  split,
  isCurrent,
  month,
}: {
  income: number
  expense: number
  split: ReturnType<typeof incomeSplit>
  isCurrent: boolean
  month: MonthKey
}) {
  const balance = income - expense
  const empty = income === 0 && expense === 0
  const data = split.over
    ? [{ name: 'Uscite', value: Math.max(expense, 1), color: tokenVar('danger') }]
    : [
        { name: 'Uscite', value: split.spent, color: tokenVar('danger') },
        { name: 'Rimasti', value: split.left, color: tokenVar('success') },
      ].filter((d) => d.value > 0)

  return (
    <Card className="lg:row-span-1">
      <CardHeader
        title={
          isCurrent ? (
            'Questo mese'
          ) : (
            <span className="first-letter:uppercase">{formatMonth(month)}</span>
          )
        }
        subtitle="Il cerchio intero sono i soldi entrati"
      />
      {empty ? (
        <EmptyState
          icon={<PieIcon className="size-7" />}
          title="Nessun movimento"
          description="Registra entrate e uscite per vedere come si divide il mese."
        />
      ) : (
        <>
          {split.over && (
            <div
              role="alert"
              className="mb-4 flex items-start gap-3 rounded-2xl px-4 py-3 text-sm"
              style={{ background: `color-mix(in srgb, ${tokenVar('danger')} 14%, transparent)` }}
            >
              <AlertTriangle className="mt-0.5 size-5 shrink-0 text-danger" />
              <span>
                <b>Le uscite superano le entrate</b> di {formatEuro(split.overBy)}.
                {income === 0 ? ' Non hai ancora registrato entrate questo mese.' : ''}
              </span>
            </div>
          )}
          <div className="grid items-center gap-5 sm:grid-cols-[minmax(0,220px)_1fr]">
            <div className="relative mx-auto aspect-square w-full max-w-[220px]">
              <ResponsiveContainer>
                <PieChart>
                  <Pie
                    data={data}
                    dataKey="value"
                    innerRadius="68%"
                    outerRadius="100%"
                    startAngle={90}
                    endAngle={-270}
                    stroke={tokenVar('surface')}
                    strokeWidth={2}
                    animationDuration={350}
                    cornerRadius={4}
                  >
                    {data.map((d) => (
                      <Cell key={d.name} fill={d.color} />
                    ))}
                  </Pie>
                  <Tooltip
                    content={({ active, payload }) =>
                      active && payload?.length ? (
                        <TooltipBox
                          title={String(payload[0].name)}
                          rows={[
                            [
                              'Importo',
                              formatEuro(payload[0].name === 'Uscite' ? expense : split.left),
                            ],
                            [
                              'Delle entrate',
                              pct(payload[0].name === 'Uscite' ? expense : split.left, income),
                            ],
                          ]}
                        />
                      ) : null
                    }
                  />
                </PieChart>
              </ResponsiveContainer>
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
                <span className="text-xs text-muted">Rimanenza</span>
                <span
                  className={cn('text-xl font-bold tabular-nums', balance < 0 && 'text-danger')}
                >
                  {formatEuro(balance)}
                </span>
              </div>
            </div>
            <div className="grid gap-4">
              <Stat label="Entrate" value={formatEuro(income)} />
              <LegendRow
                color={tokenVar('danger')}
                label="Uscite"
                value={formatEuro(expense)}
                sub={`${pct(expense, income)} delle entrate`}
              />
              <LegendRow
                color={tokenVar('success')}
                label="Rimasti"
                value={formatEuro(split.left)}
                sub={income > 0 ? `${pct(split.left, income)} delle entrate` : undefined}
              />
            </div>
          </div>
        </>
      )}
    </Card>
  )
}

function DonutWithLegend({
  slices,
  total,
  label,
}: {
  slices: Slice[]
  total: number
  label: string
}) {
  return (
    <div className="grid items-center gap-5 sm:grid-cols-[minmax(0,180px)_1fr]">
      <div className="relative mx-auto aspect-square w-full max-w-[180px]">
        <ResponsiveContainer>
          <PieChart>
            <Pie
              data={slices}
              dataKey="amount"
              nameKey="name"
              innerRadius="66%"
              outerRadius="100%"
              startAngle={90}
              endAngle={-270}
              stroke={tokenVar('surface')}
              strokeWidth={2}
              cornerRadius={4}
              animationDuration={350}
            >
              {slices.map((s) => (
                <Cell key={s.key} fill={s.color} />
              ))}
            </Pie>
            <Tooltip
              content={({ active, payload }) => {
                if (!active || !payload?.length) return null
                const s = payload[0].payload as Slice
                return (
                  <TooltipBox
                    title={`${s.emoji} ${s.name}`}
                    rows={[
                      ['Importo', formatEuro(s.amount)],
                      ['Quota', pct(s.amount, total)],
                    ]}
                  />
                )
              }}
            />
          </PieChart>
        </ResponsiveContainer>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-xs text-muted">{label}</span>
          <span className="text-lg font-bold tabular-nums">{formatEuroShort(total)}</span>
        </div>
      </div>
      <ul className="grid gap-2">
        {slices.map((s) => (
          <li key={s.key} className="flex items-center gap-2.5 text-sm">
            <span
              className="size-3 shrink-0 rounded-full"
              style={{ background: s.color }}
              aria-hidden
            />
            <span className="min-w-0 flex-1 truncate">
              <span aria-hidden>{s.emoji}</span> {s.name}
            </span>
            <span className="shrink-0 font-semibold tabular-nums">{formatEuro(s.amount)}</span>
            <span className="w-10 shrink-0 text-right text-xs text-muted tabular-nums">
              {pct(s.amount, total)}
            </span>
          </li>
        ))}
      </ul>
    </div>
  )
}

function LegendRow({
  color,
  label,
  value,
  sub,
}: {
  color: string
  label: string
  value: string
  sub?: string
}) {
  return (
    <div className="flex items-start gap-2.5">
      <span
        className="mt-1.5 size-3 shrink-0 rounded-full"
        style={{ background: color }}
        aria-hidden
      />
      <div>
        <div className="text-sm text-muted">{label}</div>
        <div className="text-xl leading-tight font-bold tabular-nums">{value}</div>
        {sub && <div className="text-xs text-muted">{sub}</div>}
      </div>
    </div>
  )
}

function LegendDot({ color, label }: { color: string; label: string }) {
  return (
    <span className="flex items-center gap-1.5">
      <span className="size-2.5 rounded-full" style={{ background: color }} aria-hidden />
      {label}
    </span>
  )
}
