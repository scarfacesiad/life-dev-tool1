import { useMemo, useState } from 'react'
import {
  ArrowDownRight,
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  Crown,
  Minus,
  Repeat2,
  Tag,
} from 'lucide-react'
import { Card, IconButton } from '@/components/ui'
import { addDaysKey, formatDayLong, formatDayShort, weekStartKey } from '@/lib/dates'
import { formatEuro } from '@/lib/money'
import { formatNumber } from '@/lib/numbers'
import { useToday } from '@/lib/useToday'
import { cn } from '@/lib/cn'
import { useMoneyCategories, useTransactionsBetween } from './api'
import { weeklyInsights } from './stats'

/** Box "Dove sono andati i soldi" della settimana (lun–dom). Usato in Money e in Home. */
export function WeeklyBox({
  className,
  navigable = true,
  stacked = false,
}: {
  className?: string
  navigable?: boolean
  /** Voci una sotto l'altra anche su PC (colonna stretta della Home). */
  stacked?: boolean
}) {
  const today = useToday()
  const currentWeek = weekStartKey(today)
  const [weekStart, setWeekStart] = useState(currentWeek)
  const list = useTransactionsBetween(addDaysKey(weekStart, -7), addDaysKey(weekStart, 6))
  const categories = useMoneyCategories(true)
  const w = useMemo(() => weeklyInsights(list, weekStart), [list, weekStart])
  const cat = (id: string) => categories.find((c) => c.id === id)
  const isCurrent = weekStart === currentWeek
  const label = isCurrent ? 'questa settimana' : 'in quella settimana'

  const change = w.topCategory?.change ?? null
  const top = w.topCategory ? cat(w.topCategory.categoryId) : undefined
  const biggestCat = w.biggest ? cat(w.biggest.categoryId) : undefined

  return (
    <Card variant="strong" className={className}>
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div className="min-w-0 basis-full sm:basis-auto sm:flex-1">
          <h2 className="text-lg font-semibold">Dove sono andati i soldi</h2>
          <p className="text-sm opacity-70">
            {isCurrent ? 'Questa settimana' : 'Settimana'} · {formatDayShort(w.weekStart)} –{' '}
            {formatDayShort(w.weekEnd)}
          </p>
        </div>
        <div className="flex-1 sm:flex-none sm:text-right">
          <div className="text-2xl leading-none font-bold tabular-nums">{formatEuro(w.total)}</div>
          <div className="mt-1 text-xs opacity-70">
            {w.count} {w.count === 1 ? 'spesa' : 'spese'}
          </div>
        </div>
        {navigable && (
          <div className="flex gap-1">
            <IconButton
              label="Settimana precedente"
              size="sm"
              variant="strong"
              className="bg-white/10"
              onClick={() => setWeekStart(addDaysKey(weekStart, -7))}
            >
              <ChevronLeft className="size-5" />
            </IconButton>
            <IconButton
              label="Settimana successiva"
              size="sm"
              variant="strong"
              className="bg-white/10"
              disabled={isCurrent}
              onClick={() => setWeekStart(addDaysKey(weekStart, 7))}
            >
              <ChevronRight className="size-5" />
            </IconButton>
          </div>
        )}
      </div>

      {w.count === 0 ? (
        <p className="rounded-2xl bg-white/8 px-4 py-3 text-sm opacity-80">
          Nessuna spesa {label}.{' '}
          {isCurrent && 'Quando ne registri, qui vedi dove finiscono i soldi.'}
        </p>
      ) : (
        <ul className={cn('grid gap-2', !stacked && 'md:grid-cols-3')}>
          {w.biggest && (
            <Insight icon={<Crown className="size-4" />}>
              La spesa più grande {label}: <b>{w.biggest.description || biggestCat?.name}</b> –{' '}
              <b>{formatEuro(w.biggest.amount)}</b>
              <span className="opacity-70">
                {' '}
                ({biggestCat?.name}, {formatDayLong(w.biggest.day)})
              </span>
            </Insight>
          )}
          <Insight icon={<Repeat2 className="size-4" />}>
            {w.frequent ? (
              <>
                Hai comprato <b>{w.frequent.description}</b> <b>{w.frequent.count} volte</b> {label}
                , per un totale di <b>{formatEuro(w.frequent.total)}</b>
              </>
            ) : (
              <span className="opacity-70">Nessun acquisto ripetuto {label}.</span>
            )}
          </Insight>
          {w.topCategory && (
            <Insight icon={<Tag className="size-4" />}>
              Hai speso di più in{' '}
              <b>
                {top?.emoji} {top?.name}
              </b>
              : <b>{formatEuro(w.topCategory.amount)}</b>
              <span
                className={cn(
                  'mt-1 flex items-center gap-1 text-xs font-semibold',
                  change == null
                    ? 'opacity-70'
                    : change > 0
                      ? 'text-danger'
                      : change < 0
                        ? 'text-success'
                        : 'opacity-70',
                )}
              >
                {change == null ? (
                  'Niente in questa categoria la settimana prima'
                ) : (
                  <>
                    {change > 0 ? (
                      <ArrowUpRight className="size-4" aria-hidden />
                    ) : change < 0 ? (
                      <ArrowDownRight className="size-4" aria-hidden />
                    ) : (
                      <Minus className="size-4" aria-hidden />
                    )}
                    {change === 0
                      ? 'Uguale alla settimana prima'
                      : `${change > 0 ? '+' : '−'}${formatNumber(Math.abs(change), 0)}% rispetto alla settimana prima (${formatEuro(w.topCategory.previousAmount)})`}
                  </>
                )}
              </span>
            </Insight>
          )}
        </ul>
      )}
    </Card>
  )
}

function Insight({ icon, children }: { icon: React.ReactNode; children: React.ReactNode }) {
  return (
    <li className="flex gap-3 rounded-2xl bg-white/8 px-4 py-3 text-sm leading-snug">
      <span className="mt-0.5 shrink-0 opacity-70">{icon}</span>
      <span className="min-w-0">{children}</span>
    </li>
  )
}
