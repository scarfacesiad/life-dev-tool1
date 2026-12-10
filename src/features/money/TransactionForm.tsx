import { useMemo, useState } from 'react'
import { Repeat, Trash2 } from 'lucide-react'
import {
  Button,
  DateField,
  SegmentedControl,
  Sheet,
  Switch,
  TextField,
  useToast,
} from '@/components/ui'
import { repos } from '@/db/repo'
import type { ID, Transaction, TransactionType } from '@/db/types'
import { monthOfDay } from '@/lib/dates'
import { formatEuro, parseEuro } from '@/lib/money'
import { useToday } from '@/lib/useToday'
import {
  buildDescriptionIndex,
  deleteTransaction,
  restoreTransaction,
  saveRecurring,
  saveTransaction,
  suggestDescriptions,
  useMoneyCategories,
  useTransactionsOfType,
} from './api'
import { CategoryPicker } from './CategoryPicker'

/** Form entrata/uscita: nuovo movimento oppure modifica di uno esistente. */
export function TransactionForm({
  open,
  onClose,
  transaction,
  initialType = 'expense',
}: {
  open: boolean
  onClose: () => void
  transaction?: Transaction
  initialType?: TransactionType
}) {
  const title = transaction
    ? 'Modifica movimento'
    : initialType === 'income'
      ? 'Nuova entrata'
      : 'Nuova spesa'
  return (
    <Sheet open={open} onClose={onClose} title={title}>
      {open && (
        <FormBody
          key={transaction?.id ?? `new-${initialType}`}
          transaction={transaction}
          initialType={initialType}
          onDone={onClose}
        />
      )}
    </Sheet>
  )
}

function FormBody({
  transaction,
  initialType,
  onDone,
}: {
  transaction?: Transaction
  initialType: TransactionType
  onDone: () => void
}) {
  const today = useToday()
  const toast = useToast()
  const categories = useMoneyCategories(true)

  const [type, setType] = useState<TransactionType>(transaction?.type ?? initialType)
  const [amount, setAmount] = useState(
    transaction ? (transaction.amount / 100).toFixed(2).replace('.', ',') : '',
  )
  const [description, setDescription] = useState(transaction?.description ?? '')
  const [categoryId, setCategoryId] = useState<ID | null>(transaction?.categoryId ?? null)
  const [categoryTouched, setCategoryTouched] = useState(!!transaction)
  const [day, setDay] = useState(transaction?.day ?? today)
  const [repeat, setRepeat] = useState(false)
  const [error, setError] = useState<{ field: 'amount' | 'category'; message: string } | null>(null)
  const [descFocused, setDescFocused] = useState(false)

  const history = useTransactionsOfType(type)
  const index = useMemo(() => buildDescriptionIndex(history), [history])
  const suggestions = useMemo(
    () => suggestDescriptions(index, description, 6),
    [index, description],
  )

  // categoria valida per il tipo scelto (cambiando tipo si azzera)
  const category = categories.find((c) => c.id === categoryId && c.type === type) ?? null

  const changeType = (t: TransactionType) => {
    setType(t)
    if (category?.type !== t) {
      setCategoryId(null)
      setCategoryTouched(false)
    }
    setError(null)
  }

  const pickSuggestion = (s: (typeof suggestions)[number]) => {
    setDescription(s.description)
    // la categoria usata l'ultima volta, se non l'ho già scelta io
    if (!categoryTouched && categories.some((c) => c.id === s.categoryId && !c.archived)) {
      setCategoryId(s.categoryId)
    }
  }

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    const cents = parseEuro(amount)
    if (cents == null || cents <= 0)
      return setError({ field: 'amount', message: 'Inserisci un importo valido' })
    if (!category)
      return setError({
        field: 'category',
        message: type === 'expense' ? 'Scegli una categoria' : 'Scegli una fonte',
      })
    const input = { type, amount: cents, day, categoryId: category.id, description }
    const saved = await saveTransaction(input, transaction)
    if (repeat && !transaction) {
      // il movimento di quel mese è appena stato registrato: non va richiesto di nuovo
      const rec = await saveRecurring(
        { ...input, dayOfMonth: Number(day.slice(8, 10)) },
        undefined,
        monthOfDay(day),
      )
      if (rec) await repos.transactions.update(saved.id, { recurringId: rec.id })
    }
    toast.show(
      transaction
        ? 'Movimento aggiornato'
        : `${type === 'expense' ? 'Spesa' : 'Entrata'} di ${formatEuro(cents)} registrata`,
      { kind: 'success' },
    )
    onDone()
  }

  const remove = async () => {
    if (!transaction) return
    await deleteTransaction(transaction)
    toast.show('Movimento eliminato', {
      action: { label: 'Annulla', onClick: () => restoreTransaction(transaction) },
    })
    onDone()
  }

  const showSuggestions = suggestions.length > 0 && (descFocused || !description)

  return (
    <form onSubmit={submit} className="grid gap-5">
      {!transaction?.recurringId && (
        <SegmentedControl<TransactionType>
          ariaLabel="Tipo di movimento"
          className="w-full"
          value={type}
          onChange={changeType}
          options={[
            { value: 'expense', label: 'Uscita' },
            { value: 'income', label: 'Entrata' },
          ]}
        />
      )}

      <TextField
        label="Importo"
        inputMode="decimal"
        autoComplete="off"
        value={amount}
        autoFocus={!transaction}
        onChange={(e) => {
          setAmount(e.target.value)
          setError(null)
        }}
        placeholder="0,00"
        suffix="€"
        className="[&_input]:text-2xl [&_input]:font-bold"
        error={error?.field === 'amount' ? error.message : undefined}
      />

      <div>
        <TextField
          label={type === 'expense' ? 'Cosa hai comprato?' : 'Descrizione (facoltativa)'}
          value={description}
          autoComplete="off"
          onChange={(e) => setDescription(e.target.value)}
          onFocus={() => setDescFocused(true)}
          onBlur={() => setTimeout(() => setDescFocused(false), 150)}
          placeholder={
            type === 'expense' ? 'Es. Monster, Pacchetto sigarette' : 'Es. Stipendio dicembre'
          }
          maxLength={80}
        />
        {showSuggestions && (
          <div className="mt-2 flex flex-wrap gap-1.5" aria-label="Suggerimenti">
            {suggestions.map((s) => {
              const c = categories.find((x) => x.id === s.categoryId)
              return (
                <button
                  key={s.key}
                  type="button"
                  // mousedown: evita che il blur nasconda i suggerimenti prima del click
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => pickSuggestion(s)}
                  className="flex min-h-9 items-center gap-1.5 rounded-full bg-surface-muted px-3 text-sm transition hover:brightness-95 active:scale-95"
                >
                  {c && <span aria-hidden>{c.emoji}</span>}
                  {s.description}
                  {s.count > 1 && <span className="text-xs text-muted">×{s.count}</span>}
                </button>
              )
            })}
          </div>
        )}
      </div>

      <div>
        <CategoryPicker
          type={type}
          categories={categories}
          value={category?.id ?? null}
          onChange={(id) => {
            setCategoryId(id)
            setCategoryTouched(true)
            setError(null)
          }}
        />
        {error?.field === 'category' && (
          <p className="mt-1.5 text-xs text-danger">{error.message}</p>
        )}
      </div>

      <DateField value={day} onChange={setDay} today={today} />

      {!transaction && (
        <div className="rounded-2xl bg-surface px-4 py-1">
          <Switch
            checked={repeat}
            onChange={setRepeat}
            label={
              <span className="flex items-center gap-2">
                <Repeat className="size-4 text-muted" />
                Ripeti ogni mese il giorno {Number(day.slice(8, 10))}
              </span>
            }
          />
          {repeat && (
            <p className="pb-3 text-xs text-muted">
              Ogni mese ti chiederò conferma prima di registrarlo.
            </p>
          )}
        </div>
      )}

      <div className="flex gap-3">
        {transaction && (
          <Button variant="secondary" icon={<Trash2 className="size-4" />} onClick={remove}>
            Elimina
          </Button>
        )}
        <Button type="submit" block size="lg" className="flex-1">
          {transaction
            ? 'Salva modifiche'
            : type === 'expense'
              ? 'Aggiungi spesa'
              : 'Aggiungi entrata'}
        </Button>
      </div>
    </form>
  )
}
