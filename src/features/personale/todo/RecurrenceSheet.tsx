import { useState } from 'react'
import { Pencil, Plus, Trash2 } from 'lucide-react'
import { Button, IconButton, Sheet, TextField } from '@/components/ui'
import type { TodoRecurrence, Weekday } from '@/db/types'
import { WEEKDAY_SHORT } from '@/lib/dates'
import {
  describeWeekdays,
  deleteRecurrence, ensureRecurringForDay, saveRecurrence,
  useRecurrences,
} from './api'

const DAYS: Weekday[] = [1, 2, 3, 4, 5, 6, 7]

export function RecurrenceSheet({ open, onClose, today }: { open: boolean; onClose: () => void; today: string }) {
  const recs = useRecurrences()
  const [editing, setEditing] = useState<TodoRecurrence | 'new' | null>(null)

  return (
    <Sheet open={open} onClose={onClose} title="To-do ricorrenti">
      <p className="mb-4 text-sm text-muted">
        Le cose basic che ripeti: compaiono da sole nei giorni scelti. Modificare una to-do di un giorno non cambia la ricorrenza.
      </p>
      {recs.length > 0 && (
        <ul className="mb-4 divide-y divide-border rounded-3xl bg-surface px-4">
          {recs.map((r) => (
            <li key={r.id} className="flex min-h-14 items-center gap-2">
              <div className="min-w-0 flex-1">
                <div className="truncate font-medium">{r.title}</div>
                <div className="text-xs text-muted">{describeWeekdays(r.weekdays)}</div>
              </div>
              <IconButton label="Modifica" size="sm" variant="ghost" onClick={() => setEditing(r)}>
                <Pencil className="size-4" />
              </IconButton>
              <IconButton label="Elimina" size="sm" variant="ghost" onClick={() => deleteRecurrence(r.id)}>
                <Trash2 className="size-4 text-danger" />
              </IconButton>
            </li>
          ))}
        </ul>
      )}
      {editing ? (
        <RecurrenceForm
          key={editing === 'new' ? 'new' : editing.id}
          existing={editing === 'new' ? undefined : editing}
          onDone={async (saved) => {
            setEditing(null)
            if (saved) await ensureRecurringForDay(today)
          }}
        />
      ) : (
        <Button block variant="secondary" icon={<Plus className="size-4" />} onClick={() => setEditing('new')}>
          Nuova ricorrente
        </Button>
      )}
    </Sheet>
  )
}

function RecurrenceForm({ existing, onDone }: { existing?: TodoRecurrence; onDone: (saved: boolean) => void }) {
  const [title, setTitle] = useState(existing?.title ?? '')
  const [days, setDays] = useState<Weekday[]>(existing?.weekdays ?? DAYS)

  const toggle = (d: Weekday) =>
    setDays((cur) => (cur.includes(d) ? cur.filter((x) => x !== d) : [...cur, d].sort() as Weekday[]))

  return (
    <form
      className="grid gap-4 rounded-3xl bg-surface-muted p-4"
      onSubmit={async (e) => {
        e.preventDefault()
        if (!title.trim() || !days.length) return
        await saveRecurrence({ title: title.trim(), weekdays: days.length === 7 ? null : days }, existing)
        onDone(true)
      }}
    >
      <TextField label="Cosa" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Es. Rifare il letto" autoFocus />
      <fieldset>
        <legend className="mb-1.5 text-sm font-medium text-muted">Giorni</legend>
        <div className="flex gap-1.5">
          {DAYS.map((d) => (
            <button
              key={d}
              type="button"
              aria-pressed={days.includes(d)}
              onClick={() => toggle(d)}
              className="flex size-11 items-center justify-center rounded-full bg-surface text-sm font-semibold capitalize transition aria-pressed:bg-accent aria-pressed:text-on-accent"
            >
              {WEEKDAY_SHORT[d].slice(0, 2)}
            </button>
          ))}
        </div>
      </fieldset>
      <div className="flex gap-2">
        <Button variant="ghost" onClick={() => onDone(false)}>
          Annulla
        </Button>
        <Button type="submit" className="flex-1" disabled={!title.trim() || !days.length}>
          Salva
        </Button>
      </div>
    </form>
  )
}
