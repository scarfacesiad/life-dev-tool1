import { useState } from 'react'
import { Check, Plus, X } from 'lucide-react'
import { IconButton } from '@/components/ui'
import type { ID, MoneyCategory, TransactionType } from '@/db/types'
import { addCategory } from './api'

/** Scelta categoria (uscite) o fonte (entrate) a chip, con creazione al volo. */
export function CategoryPicker({
  type,
  categories,
  value,
  onChange,
}: {
  type: TransactionType
  categories: MoneyCategory[]
  value: ID | null
  onChange: (id: ID) => void
}) {
  const [creating, setCreating] = useState(false)
  const [name, setName] = useState('')
  const [emoji, setEmoji] = useState('')
  const list = categories.filter((c) => c.type === type && (!c.archived || c.id === value))
  const label = type === 'expense' ? 'Categoria' : 'Fonte'

  const create = async () => {
    if (!name.trim()) return
    const c = await addCategory(type, name, emoji.trim())
    onChange(c.id)
    setCreating(false)
    setName('')
    setEmoji('')
  }

  return (
    <fieldset>
      <legend className="mb-1.5 text-sm font-medium text-muted">{label}</legend>
      <div className="flex flex-wrap gap-2">
        {list.map((c) => (
          <button
            key={c.id}
            type="button"
            aria-pressed={c.id === value}
            onClick={() => onChange(c.id)}
            className="flex min-h-10 items-center gap-1.5 rounded-full bg-surface px-3.5 text-sm font-medium shadow-soft transition active:scale-95 aria-pressed:text-white aria-pressed:shadow-none"
            style={c.id === value ? { background: c.color } : undefined}
          >
            <span aria-hidden>{c.emoji}</span>
            {c.name}
          </button>
        ))}
        {!creating && (
          <button
            type="button"
            onClick={() => setCreating(true)}
            className="flex min-h-10 items-center gap-1 rounded-full border border-dashed border-border px-3.5 text-sm font-medium text-muted"
          >
            <Plus className="size-4" />
            Nuova
          </button>
        )}
      </div>
      {creating && (
        <div className="mt-2 flex items-center gap-2">
          <input
            aria-label="Emoji"
            value={emoji}
            onChange={(e) => setEmoji([...e.target.value].slice(-1)[0] ?? '')}
            placeholder={type === 'expense' ? '🏷️' : '💰'}
            className="size-11 shrink-0 rounded-2xl border border-border bg-surface text-center text-xl outline-none focus:border-accent"
          />
          <input
            aria-label={`Nome nuova ${label.toLowerCase()}`}
            value={name}
            autoFocus
            onChange={(e) => setName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault()
                create()
              }
              if (e.key === 'Escape') {
                e.stopPropagation()
                setCreating(false)
              }
            }}
            placeholder={type === 'expense' ? 'Es. Regali' : 'Es. Vinted'}
            className="min-h-11 min-w-0 flex-1 rounded-2xl border border-border bg-surface px-4 outline-none focus:border-accent"
          />
          <IconButton
            label="Crea"
            size="md"
            variant="primary"
            onClick={create}
            disabled={!name.trim()}
          >
            <Check className="size-5" />
          </IconButton>
          <IconButton label="Annulla" size="md" variant="ghost" onClick={() => setCreating(false)}>
            <X className="size-5" />
          </IconButton>
        </div>
      )}
    </fieldset>
  )
}
