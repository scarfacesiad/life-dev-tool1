import { useState } from 'react'
import { AlignLeft, CalendarDays, Clock, Pencil, Tag, Trash2 } from 'lucide-react'
import {
  Button,
  IconButton,
  Sheet,
  Switch,
  TextArea,
  TextField,
  TimeInput,
  useToast,
} from '@/components/ui'
import type { CalendarCategory, CalendarEvent, DayKey, ID } from '@/db/types'
import { cn } from '@/lib/cn'
import { minutesToTime, timeToMinutes } from '@/lib/time'
import { deleteEvent, type EventInput, restoreEvent, saveEvent } from './api'
import { DEFAULT_EVENT_COLOR, eventColor } from './colors'
import { type EventDraft, eventWhen, longDate } from './events'

/** Dettaglio di un evento (come il popover di Google Calendar). */
export function EventDetail({
  event,
  categories,
  onClose,
  onEdit,
}: {
  event: CalendarEvent | null
  categories: Map<ID, CalendarCategory>
  onClose: () => void
  onEdit: (e: CalendarEvent) => void
}) {
  const toast = useToast()
  if (!event) return null
  const color = eventColor(event, categories)
  const cat = event.categoryId ? categories.get(event.categoryId) : undefined
  return (
    <Sheet open onClose={onClose} size="sm">
      <div className="-mt-1 mb-2 flex justify-end gap-1">
        <IconButton label="Modifica" size="sm" variant="ghost" onClick={() => onEdit(event)}>
          <Pencil className="size-4" />
        </IconButton>
        <IconButton
          label="Elimina"
          size="sm"
          variant="ghost"
          onClick={async () => {
            await deleteEvent(event)
            onClose()
            toast.show('Evento eliminato', {
              action: { label: 'Annulla', onClick: () => void restoreEvent(event) },
            })
          }}
        >
          <Trash2 className="size-4" />
        </IconButton>
      </div>
      <div className="flex gap-4">
        <span className="mt-1.5 size-4 shrink-0 rounded" style={{ background: color }} />
        <div className="min-w-0">
          <h2 className="text-xl leading-tight font-semibold break-words">{event.title}</h2>
          <p className="mt-1 text-sm text-muted first-letter:uppercase">{eventWhen(event)}</p>
        </div>
      </div>
      {cat && (
        <div className="mt-4 flex items-center gap-4 text-sm">
          <CalendarDays className="size-4 shrink-0 text-muted" />
          {cat.name}
        </div>
      )}
      {event.description && (
        <div className="mt-3 flex gap-4 text-sm">
          <AlignLeft className="mt-0.5 size-4 shrink-0 text-muted" />
          <p className="min-w-0 break-words whitespace-pre-wrap">{event.description}</p>
        </div>
      )}
    </Sheet>
  )
}

/** Campo data con il nome del giorno ("giovedì 10 dicembre 2026") e il calendario nativo. */
function DateInput({
  value,
  onChange,
  label,
}: {
  value: DayKey
  onChange: (d: DayKey) => void
  label: string
}) {
  return (
    <label className="relative flex min-h-11 cursor-pointer items-center rounded-2xl bg-surface-muted px-4 text-sm font-medium first-letter:uppercase">
      <span className="first-letter:uppercase">{longDate(value)}</span>
      <input
        type="date"
        aria-label={label}
        value={value}
        onChange={(e) => e.target.value && onChange(e.target.value)}
        className="absolute inset-0 cursor-pointer opacity-0"
      />
    </label>
  )
}

/** Form di creazione/modifica evento. */
export function EventForm({
  draft,
  categories,
  onClose,
}: {
  draft: EventDraft | null
  categories: CalendarCategory[]
  onClose: () => void
}) {
  if (!draft) return null
  return (
    <EventFormInner
      key={draft.existing?.id ?? `${draft.day}-${draft.startTime}`}
      draft={draft}
      categories={categories}
      onClose={onClose}
    />
  )
}

function EventFormInner({
  draft,
  categories,
  onClose,
}: {
  draft: EventDraft
  categories: CalendarCategory[]
  onClose: () => void
}) {
  const toast = useToast()
  const [v, setV] = useState<EventInput>(draft)
  const [saving, setSaving] = useState(false)
  const set = (patch: Partial<EventInput>) => setV((s) => ({ ...s, ...patch }))
  const overnight =
    !v.allDay && v.startTime && v.endTime && timeToMinutes(v.endTime) <= timeToMinutes(v.startTime)
  const valid = v.allDay ? v.endDay >= v.day : !!v.startTime && !!v.endTime

  async function submit(e?: React.FormEvent) {
    e?.preventDefault()
    if (!valid || saving) return
    setSaving(true)
    try {
      await saveEvent(v, draft.existing)
      toast.show(draft.existing ? 'Evento aggiornato' : 'Evento creato', { kind: 'success' })
      onClose()
    } finally {
      setSaving(false)
    }
  }

  return (
    <Sheet
      open
      onClose={onClose}
      title={draft.existing ? 'Modifica evento' : 'Nuovo evento'}
      footer={
        <>
          <Button variant="secondary" className="flex-1" onClick={onClose}>
            Annulla
          </Button>
          <Button className="flex-1" onClick={() => void submit()} disabled={!valid || saving}>
            Salva
          </Button>
        </>
      }
    >
      <form onSubmit={submit} className="flex flex-col gap-4">
        <TextField
          aria-label="Titolo"
          placeholder="Aggiungi titolo"
          autoFocus
          maxLength={120}
          value={v.title}
          onChange={(e) => set({ title: e.target.value })}
        />

        <div className="flex gap-3">
          <Clock className="mt-3 size-5 shrink-0 text-muted" />
          <div className="flex min-w-0 flex-1 flex-col gap-2">
            {v.allDay ? (
              <>
                <DateInput
                  label="Dal giorno"
                  value={v.day}
                  onChange={(d) => set({ day: d, endDay: d > v.endDay ? d : v.endDay })}
                />
                <DateInput
                  label="Al giorno"
                  value={v.endDay}
                  onChange={(d) => set({ endDay: d })}
                />
                {v.endDay < v.day && (
                  <p className="text-xs text-danger">L’ultimo giorno è prima del primo.</p>
                )}
              </>
            ) : (
              <>
                <DateInput
                  label="Data"
                  value={v.day}
                  onChange={(d) => set({ day: d, endDay: d })}
                />
                <div className="flex items-center gap-2">
                  <TimeInput
                    ariaLabel="Inizio"
                    className="flex-1"
                    value={v.startTime}
                    allowEmpty={false}
                    onChange={(t) => {
                      // sposta anche la fine mantenendo la durata
                      const dur = timeToMinutes(v.endTime) - timeToMinutes(v.startTime)
                      set({
                        startTime: t,
                        endTime: minutesToTime(timeToMinutes(t) + (dur > 0 ? dur : 60)),
                      })
                    }}
                  />
                  <span className="text-muted">–</span>
                  <TimeInput
                    ariaLabel="Fine"
                    className="flex-1"
                    value={v.endTime}
                    allowEmpty={false}
                    onChange={(t) => set({ endTime: t })}
                  />
                </div>
                {overnight && <p className="text-xs text-muted">Termina il giorno dopo.</p>}
              </>
            )}
            <Switch
              label="Tutto il giorno"
              checked={v.allDay}
              onChange={(allDay) => set({ allDay, endDay: v.day })}
            />
          </div>
        </div>

        <div className="flex gap-3">
          <Tag className="mt-2 size-5 shrink-0 text-muted" />
          <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Categoria">
            {[
              { id: null as ID | null, name: 'Nessuna', color: DEFAULT_EVENT_COLOR },
              ...categories,
            ].map((c) => (
              <button
                key={c.id ?? 'none'}
                type="button"
                role="radio"
                aria-checked={v.categoryId === c.id}
                onClick={() => set({ categoryId: c.id })}
                className={cn(
                  'flex min-h-9 items-center gap-2 rounded-full border px-3 text-sm transition',
                  v.categoryId === c.id
                    ? 'border-text bg-surface font-semibold'
                    : 'border-border text-muted',
                )}
              >
                <span className="size-3 rounded-full" style={{ background: c.color }} />
                {c.name}
              </button>
            ))}
          </div>
        </div>

        <div className="flex gap-3">
          <AlignLeft className="mt-3 size-5 shrink-0 text-muted" />
          <TextArea
            aria-label="Descrizione"
            className="flex-1"
            placeholder="Aggiungi descrizione"
            rows={3}
            value={v.description}
            onChange={(e) => set({ description: e.target.value })}
          />
        </div>
      </form>
    </Sheet>
  )
}
