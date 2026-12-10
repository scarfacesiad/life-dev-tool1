import { useState } from 'react'
import { Button, ColorPicker, SegmentedControl, Select, Sheet, TextField } from '@/components/ui'
import type { Addiction, AddictionKind } from '@/db/types'
import { useMoneyCategories } from '@/features/money/api'
import { parseDecimal } from '@/lib/numbers'
import { saveAddiction } from './api'

const EMOJIS = [
  '🚬',
  '🌿',
  '📱',
  '🎮',
  '🍺',
  '🍷',
  '☕',
  '🍫',
  '🍔',
  '🥤',
  '💊',
  '🎰',
  '📺',
  '🛒',
  '🔞',
  '😴',
]

export function AddictionForm({
  open,
  onClose,
  addiction,
}: {
  open: boolean
  onClose: () => void
  addiction?: Addiction
}) {
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={addiction ? 'Modifica dipendenza' : 'Nuova dipendenza'}
    >
      {open && <FormBody key={addiction?.id ?? 'new'} addiction={addiction} onDone={onClose} />}
    </Sheet>
  )
}

function FormBody({ addiction, onDone }: { addiction?: Addiction; onDone: () => void }) {
  const [name, setName] = useState(addiction?.name ?? '')
  const [emoji, setEmoji] = useState(addiction?.emoji ?? '🚬')
  const [color, setColor] = useState(addiction?.color ?? '#E5603D')
  const [kind, setKind] = useState<AddictionKind>(addiction?.kind ?? 'count')
  const [limit, setLimit] = useState(
    addiction?.dailyLimit != null ? String(addiction.dailyLimit) : '',
  )
  const [spendCat, setSpendCat] = useState(addiction?.expenseCategoryId ?? '')
  const [error, setError] = useState<string | null>(null)
  const expenseCats = useMoneyCategories().filter(
    (c) => c.type === 'expense' && (!c.archived || c.id === spendCat),
  )

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!name.trim()) return setError('Inserisci un nome')
    const parsed = limit.trim() ? parseDecimal(limit) : null
    if (limit.trim() && (parsed == null || parsed <= 0)) return setError('Limite non valido')
    await saveAddiction(
      {
        name: name.trim(),
        emoji,
        color,
        kind,
        dailyLimit: parsed != null ? Math.round(parsed) : null,
        expenseCategoryId: spendCat || null,
      },
      addiction,
    )
    onDone()
  }

  return (
    <form onSubmit={submit} className="grid gap-4">
      <TextField
        label="Nome"
        value={name}
        onChange={(e) => {
          setName(e.target.value)
          setError(null)
        }}
        placeholder="Es. Sigarette"
        error={error && !name.trim() ? error : undefined}
        autoFocus
      />
      <div>
        <p className="mb-1.5 text-sm font-medium text-muted">Icona</p>
        <div className="flex flex-wrap gap-1.5">
          {EMOJIS.map((em) => (
            <button
              key={em}
              type="button"
              aria-pressed={em === emoji}
              onClick={() => setEmoji(em)}
              className="flex size-11 items-center justify-center rounded-2xl bg-surface text-xl transition aria-pressed:bg-accent/15 aria-pressed:ring-2 aria-pressed:ring-accent"
            >
              {em}
            </button>
          ))}
          <input
            aria-label="Emoji personalizzata"
            value={EMOJIS.includes(emoji) ? '' : emoji}
            onChange={(e) => e.target.value && setEmoji([...e.target.value].slice(-1)[0])}
            placeholder="✏️"
            className="size-11 rounded-2xl border border-dashed border-border bg-transparent text-center text-xl outline-none focus:border-accent"
          />
        </div>
      </div>
      <ColorPicker value={color} onChange={setColor} />
      <div>
        <p className="mb-1.5 text-sm font-medium text-muted">Come la misuro</p>
        <SegmentedControl<AddictionKind>
          className="w-full"
          value={kind}
          onChange={setKind}
          options={[
            { value: 'count', label: 'Conteggio (+1)' },
            { value: 'time', label: 'Tempo (minuti)' },
          ]}
        />
      </div>
      <TextField
        label="Limite giornaliero (facoltativo)"
        inputMode="numeric"
        value={limit}
        onChange={(e) => {
          setLimit(e.target.value)
          setError(null)
        }}
        suffix={kind === 'count' ? 'pz' : 'min'}
        placeholder={kind === 'count' ? 'Es. 5' : 'Es. 60'}
        hint="La card diventa gialla dall'80% del limite e rossa quando lo superi."
        error={error && name.trim() ? error : undefined}
      />
      <Select
        label="Spesa collegata (facoltativa)"
        value={spendCat}
        onChange={(e) => setSpendCat(e.target.value)}
        hint="La card mostra quanto hai speso nel mese in questa categoria di Money."
      >
        <option value="">Nessuna</option>
        {expenseCats.map((c) => (
          <option key={c.id} value={c.id}>
            {c.emoji} {c.name}
          </option>
        ))}
      </Select>
      <Button type="submit" block size="lg">
        {addiction ? 'Salva modifiche' : 'Aggiungi dipendenza'}
      </Button>
    </form>
  )
}
