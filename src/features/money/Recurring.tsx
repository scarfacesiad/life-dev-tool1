import { useState } from 'react'
import { Pause, Pencil, Play, Plus, Repeat, Trash2 } from 'lucide-react'
import {
  Button,
  Card,
  ConfirmDialog,
  EmptyState,
  Menu,
  SegmentedControl,
  Sheet,
  TextField,
  useToast,
} from '@/components/ui'
import type { ID, MoneyCategory, RecurringTransaction, TransactionType } from '@/db/types'
import { formatDayShort } from '@/lib/dates'
import { formatEuro, parseEuro } from '@/lib/money'
import { useToday } from '@/lib/useToday'
import { cn } from '@/lib/cn'
import {
  confirmRecurring,
  deleteRecurring,
  dueRecurring,
  recurringDayInMonth,
  saveRecurring,
  setRecurringActive,
  skipRecurring,
  useMoneyCategories,
  useRecurringTransactions,
} from './api'
import { CategoryPicker } from './CategoryPicker'

/** Banner con le ricorrenze del mese da confermare (registrate solo dopo conferma). */
export function RecurringDueBanner() {
  const today = useToday()
  const recurring = useRecurringTransactions()
  const categories = useMoneyCategories(true)
  const toast = useToast()
  const due = dueRecurring(recurring, today)
  if (!due.length) return null

  return (
    <Card variant="muted" className="mb-5">
      <div className="mb-3 flex items-center gap-2 text-sm font-semibold">
        <Repeat className="size-4 text-accent" />
        {due.length === 1
          ? 'Un movimento ricorrente da confermare'
          : `${due.length} movimenti ricorrenti da confermare`}
      </div>
      <ul className="grid gap-2">
        {due.map((r) => {
          const c = categories.find((x) => x.id === r.categoryId)
          return (
            <li
              key={r.id}
              className="flex flex-wrap items-center gap-3 rounded-2xl bg-surface px-4 py-3"
            >
              <span className="text-xl" aria-hidden>
                {c?.emoji ?? '🔁'}
              </span>
              <div className="min-w-0 flex-1">
                <div className="truncate font-medium">{r.description || c?.name}</div>
                <div className="text-xs text-muted">
                  {formatDayShort(recurringDayInMonth(r.dayOfMonth, today.slice(0, 7)))} · {c?.name}
                </div>
              </div>
              <span className={cn('font-bold', r.type === 'income' ? 'text-success' : 'text-text')}>
                {r.type === 'income' ? '+' : '−'}
                {formatEuro(r.amount)}
              </span>
              <div className="flex gap-2">
                <Button size="sm" variant="ghost" onClick={() => skipRecurring(r, today)}>
                  Salta
                </Button>
                <Button
                  size="sm"
                  onClick={async () => {
                    await confirmRecurring(r, today)
                    toast.show(`"${r.description || c?.name}" registrato`, { kind: 'success' })
                  }}
                >
                  Registra
                </Button>
              </div>
            </li>
          )
        })}
      </ul>
    </Card>
  )
}

/** Gestione dei movimenti ricorrenti mensili. */
export function RecurringSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const recurring = useRecurringTransactions()
  const categories = useMoneyCategories(true)
  const [editing, setEditing] = useState<RecurringTransaction | 'new' | null>(null)
  const [toDelete, setToDelete] = useState<RecurringTransaction | null>(null)

  const close = () => {
    setEditing(null)
    onClose()
  }

  return (
    <Sheet
      open={open}
      onClose={close}
      title={
        editing
          ? editing === 'new'
            ? 'Nuovo ricorrente'
            : 'Modifica ricorrente'
          : 'Movimenti ricorrenti'
      }
    >
      {editing ? (
        <RecurringForm
          key={editing === 'new' ? 'new' : editing.id}
          recurring={editing === 'new' ? undefined : editing}
          categories={categories}
          onDone={() => setEditing(null)}
        />
      ) : (
        <>
          <p className="mb-4 text-sm text-muted">
            Affitto, abbonamenti, stipendio… Ogni mese, dal giorno indicato, ti chiedo conferma
            prima di registrarli.
          </p>
          {recurring.length === 0 ? (
            <EmptyState
              icon={<Repeat className="size-7" />}
              title="Nessun movimento ricorrente"
              actionLabel="Aggiungi ricorrente"
              onAction={() => setEditing('new')}
            />
          ) : (
            <>
              <ul className="grid gap-2">
                {recurring.map((r) => {
                  const c = categories.find((x) => x.id === r.categoryId)
                  return (
                    <li
                      key={r.id}
                      className={cn(
                        'flex items-center gap-3 rounded-2xl bg-surface py-2 pr-1 pl-4',
                        !r.active && 'opacity-55',
                      )}
                    >
                      <span className="text-xl" aria-hidden>
                        {c?.emoji ?? '🔁'}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="truncate font-medium">{r.description || c?.name}</div>
                        <div className="text-xs text-muted">
                          Ogni mese il {r.dayOfMonth} · {c?.name}
                          {!r.active && ' · in pausa'}
                        </div>
                      </div>
                      <span className={cn('font-semibold', r.type === 'income' && 'text-success')}>
                        {r.type === 'income' ? '+' : '−'}
                        {formatEuro(r.amount)}
                      </span>
                      <Menu
                        items={[
                          {
                            label: 'Modifica',
                            icon: <Pencil className="size-4" />,
                            onSelect: () => setEditing(r),
                          },
                          r.active
                            ? {
                                label: 'Metti in pausa',
                                icon: <Pause className="size-4" />,
                                onSelect: () => setRecurringActive(r, false),
                              }
                            : {
                                label: 'Riattiva',
                                icon: <Play className="size-4" />,
                                onSelect: () => setRecurringActive(r, true),
                              },
                          {
                            label: 'Elimina',
                            icon: <Trash2 className="size-4" />,
                            danger: true,
                            onSelect: () => setToDelete(r),
                          },
                        ]}
                      />
                    </li>
                  )
                })}
              </ul>
              <Button
                className="mt-4"
                variant="secondary"
                block
                icon={<Plus className="size-4" />}
                onClick={() => setEditing('new')}
              >
                Aggiungi ricorrente
              </Button>
            </>
          )}
        </>
      )}
      <ConfirmDialog
        open={!!toDelete}
        title="Eliminare il ricorrente?"
        message="I movimenti già registrati restano nella lista."
        confirmLabel="Elimina"
        danger
        onCancel={() => setToDelete(null)}
        onConfirm={async () => {
          if (toDelete) await deleteRecurring(toDelete)
          setToDelete(null)
        }}
      />
    </Sheet>
  )
}

function RecurringForm({
  recurring,
  categories,
  onDone,
}: {
  recurring?: RecurringTransaction
  categories: MoneyCategory[]
  onDone: () => void
}) {
  const [type, setType] = useState<TransactionType>(recurring?.type ?? 'expense')
  const [amount, setAmount] = useState(
    recurring ? (recurring.amount / 100).toFixed(2).replace('.', ',') : '',
  )
  const [description, setDescription] = useState(recurring?.description ?? '')
  const [categoryId, setCategoryId] = useState<ID | null>(recurring?.categoryId ?? null)
  const [dayOfMonth, setDayOfMonth] = useState(String(recurring?.dayOfMonth ?? 1))
  const [error, setError] = useState<string | null>(null)
  const category = categories.find((c) => c.id === categoryId && c.type === type)

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    const cents = parseEuro(amount)
    const dom = Number(dayOfMonth)
    if (cents == null || cents <= 0) return setError('Inserisci un importo valido')
    if (!category) return setError(type === 'expense' ? 'Scegli una categoria' : 'Scegli una fonte')
    if (!Number.isInteger(dom) || dom < 1 || dom > 31) return setError('Giorno del mese tra 1 e 31')
    await saveRecurring(
      { type, amount: cents, categoryId: category.id, description, dayOfMonth: dom },
      recurring,
    )
    onDone()
  }

  return (
    <form onSubmit={submit} className="grid gap-5">
      <SegmentedControl<TransactionType>
        ariaLabel="Tipo"
        className="w-full"
        value={type}
        onChange={(t) => {
          setType(t)
          setError(null)
        }}
        options={[
          { value: 'expense', label: 'Uscita' },
          { value: 'income', label: 'Entrata' },
        ]}
      />
      <div className="grid grid-cols-[1fr_8rem] gap-3">
        <TextField
          label="Importo"
          inputMode="decimal"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          placeholder="0,00"
          suffix="€"
          autoFocus
        />
        <TextField
          label="Giorno del mese"
          inputMode="numeric"
          value={dayOfMonth}
          onChange={(e) => setDayOfMonth(e.target.value.replace(/\D/g, '').slice(0, 2))}
        />
      </div>
      <TextField
        label="Descrizione"
        value={description}
        onChange={(e) => setDescription(e.target.value)}
        placeholder={type === 'expense' ? 'Es. Affitto, Netflix' : 'Es. Stipendio'}
        maxLength={80}
      />
      <CategoryPicker
        type={type}
        categories={categories}
        value={category?.id ?? null}
        onChange={(id) => {
          setCategoryId(id)
          setError(null)
        }}
      />
      {error && <p className="text-sm text-danger">{error}</p>}
      <div className="flex gap-3">
        <Button variant="secondary" onClick={onDone}>
          Indietro
        </Button>
        <Button type="submit" size="lg" className="flex-1">
          {recurring ? 'Salva' : 'Aggiungi'}
        </Button>
      </div>
    </form>
  )
}
