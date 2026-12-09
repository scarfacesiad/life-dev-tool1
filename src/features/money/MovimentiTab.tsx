import { useMemo, useState } from 'react'
import { Minus, Plus, Receipt, Repeat } from 'lucide-react'
import {
  Button,
  Card,
  EmptyState,
  MonthNavigator,
  SegmentedControl,
  Select,
  Stat,
} from '@/components/ui'
import type { ID, Transaction, TransactionType } from '@/db/types'
import { formatDayLong, monthOfDay } from '@/lib/dates'
import { formatEuro } from '@/lib/money'
import { useToday } from '@/lib/useToday'
import { cn } from '@/lib/cn'
import {
  filterTransactions,
  groupByDay,
  totals,
  useMoneyCategories,
  useMonthTransactions,
} from './api'
import { RecurringDueBanner, RecurringSheet } from './Recurring'
import { TransactionForm } from './TransactionForm'

type TypeFilter = TransactionType | 'all'

export function MovimentiTab() {
  const today = useToday()
  const [month, setMonth] = useState(() => monthOfDay(today))
  const [type, setType] = useState<TypeFilter>('all')
  const [categoryId, setCategoryId] = useState<ID | 'all'>('all')
  const [form, setForm] = useState<{ type: TransactionType; tx?: Transaction } | null>(null)
  const [recOpen, setRecOpen] = useState(false)

  const all = useMonthTransactions(month)
  const categories = useMoneyCategories(true)
  const catById = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories])

  const selectedCategory = categoryId === 'all' ? null : catById.get(categoryId)
  // se cambio tipo e la categoria scelta non è di quel tipo, il filtro categoria si ignora
  const effectiveCategory =
    selectedCategory && (type === 'all' || selectedCategory.type === type) ? categoryId : 'all'

  const filtered = filterTransactions(all, { type, categoryId: effectiveCategory })
  const groups = groupByDay(filtered)
  const monthTotals = totals(all)
  const filteredTotals = totals(filtered)
  const isFiltered = type !== 'all' || effectiveCategory !== 'all'

  const categoryOptions = (t: TransactionType) =>
    categories
      .filter((c) => c.type === t && (!c.archived || all.some((x) => x.categoryId === c.id)))
      .map((c) => (
        <option key={c.id} value={c.id}>
          {c.emoji} {c.name}
        </option>
      ))

  return (
    <>
      <RecurringDueBanner />

      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <MonthNavigator month={month} current={monthOfDay(today)} onChange={setMonth} />
        <div className="flex flex-wrap gap-2">
          <Button
            size="sm"
            variant="secondary"
            icon={<Repeat className="size-4" />}
            onClick={() => setRecOpen(true)}
          >
            Ricorrenti
          </Button>
          <Button
            size="sm"
            variant="secondary"
            icon={<Plus className="size-4" />}
            onClick={() => setForm({ type: 'income' })}
          >
            Entrata
          </Button>
          <Button
            size="sm"
            icon={<Minus className="size-4" />}
            onClick={() => setForm({ type: 'expense' })}
          >
            Spesa
          </Button>
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_300px]">
        <div className="min-w-0 lg:order-2">
          <Card variant="strong" className="grid grid-cols-2 gap-x-4 gap-y-5">
            <Stat
              className="col-span-2 [&>div:nth-child(2)]:text-4xl"
              label="Rimanenza del mese"
              value={
                <span className={cn(monthTotals.balance < 0 && 'text-danger')}>
                  {formatEuro(monthTotals.balance)}
                </span>
              }
            />
            <Stat
              label="Entrate"
              value={formatEuro(monthTotals.income)}
              className="[&>div:nth-child(2)]:text-xl"
            />
            <Stat
              label="Uscite"
              value={formatEuro(monthTotals.expense)}
              className="[&>div:nth-child(2)]:text-xl"
            />
          </Card>

          <div className="mt-4 grid gap-3">
            <SegmentedControl<TypeFilter>
              ariaLabel="Filtra per tipo"
              className="w-full"
              value={type}
              onChange={setType}
              options={[
                { value: 'all', label: 'Tutti' },
                { value: 'expense', label: 'Uscite' },
                { value: 'income', label: 'Entrate' },
              ]}
            />
            <Select
              aria-label="Filtra per categoria o fonte"
              value={effectiveCategory}
              onChange={(e) => setCategoryId(e.target.value)}
            >
              <option value="all">
                {type === 'income'
                  ? 'Tutte le fonti'
                  : type === 'expense'
                    ? 'Tutte le categorie'
                    : 'Tutte le categorie e fonti'}
              </option>
              {type === 'all' ? (
                <>
                  <optgroup label="Uscite">{categoryOptions('expense')}</optgroup>
                  <optgroup label="Entrate">{categoryOptions('income')}</optgroup>
                </>
              ) : (
                categoryOptions(type)
              )}
            </Select>
            {isFiltered && (
              <p className="px-1 text-sm text-muted">
                {filtered.length} {filtered.length === 1 ? 'movimento' : 'movimenti'} ·{' '}
                {type === 'income'
                  ? formatEuro(filteredTotals.income)
                  : type === 'expense'
                    ? formatEuro(filteredTotals.expense)
                    : `saldo ${formatEuro(filteredTotals.balance)}`}
                <button
                  type="button"
                  className="ml-2 font-medium text-accent"
                  onClick={() => {
                    setType('all')
                    setCategoryId('all')
                  }}
                >
                  Azzera filtri
                </button>
              </p>
            )}
          </div>
        </div>

        <div className="min-w-0 lg:order-1">
          {groups.length === 0 ? (
            <Card padded={false}>
              <EmptyState
                icon={<Receipt className="size-7" />}
                title={
                  isFiltered
                    ? 'Nessun movimento con questi filtri'
                    : 'Nessun movimento in questo mese'
                }
                description={
                  isFiltered ? undefined : 'Registra spese ed entrate: ci vogliono pochi secondi.'
                }
                actionLabel={isFiltered ? undefined : 'Aggiungi spesa'}
                onAction={isFiltered ? undefined : () => setForm({ type: 'expense' })}
              />
            </Card>
          ) : (
            <div className="grid gap-5">
              {groups.map((g) => (
                <section key={g.day}>
                  <div className="mb-2 flex items-baseline justify-between px-1 text-sm">
                    <h3 className="font-semibold first-letter:uppercase">
                      {g.day === today ? 'Oggi' : formatDayLong(g.day)}
                    </h3>
                    <span className={cn('font-medium', g.net >= 0 ? 'text-success' : 'text-muted')}>
                      {g.net >= 0 ? '+' : '−'}
                      {formatEuro(Math.abs(g.net))}
                    </span>
                  </div>
                  <Card padded={false} className="divide-y divide-border overflow-hidden">
                    {g.items.map((t) => {
                      const c = catById.get(t.categoryId)
                      return (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => setForm({ type: t.type, tx: t })}
                          className="flex min-h-16 w-full items-center gap-3 px-4 py-3 text-left transition hover:bg-surface-muted/60"
                        >
                          <span
                            className="flex size-10 shrink-0 items-center justify-center rounded-full text-lg"
                            style={{
                              background: `color-mix(in srgb, ${c?.color ?? '#999'} 18%, transparent)`,
                            }}
                            aria-hidden
                          >
                            {c?.emoji ?? '•'}
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block truncate font-medium">
                              {t.description || c?.name || 'Movimento'}
                            </span>
                            <span className="flex items-center gap-1 truncate text-xs text-muted">
                              {t.description ? c?.name : t.type === 'income' ? 'Entrata' : 'Uscita'}
                              {t.recurringId && (
                                <Repeat className="size-3" aria-label="ricorrente" />
                              )}
                            </span>
                          </span>
                          <span
                            className={cn(
                              'shrink-0 font-semibold tabular-nums',
                              t.type === 'income' ? 'text-success' : 'text-text',
                            )}
                          >
                            {t.type === 'income' ? '+' : '−'}
                            {formatEuro(t.amount)}
                          </span>
                        </button>
                      )
                    })}
                  </Card>
                </section>
              ))}
            </div>
          )}
        </div>
      </div>

      <TransactionForm
        open={!!form}
        onClose={() => setForm(null)}
        transaction={form?.tx}
        initialType={form?.type ?? 'expense'}
      />
      <RecurringSheet open={recOpen} onClose={() => setRecOpen(false)} />
    </>
  )
}
