import { useState } from 'react'
import { Link } from 'react-router-dom'
import {
  AlignLeft,
  CalendarDays,
  Check,
  Clock,
  Dumbbell,
  ListChecks,
  Pencil,
  Repeat as RepeatIcon,
  Tag,
  Trash2,
} from 'lucide-react'
import { Button, IconButton, Sheet, Switch, TextArea, TextField, TimeInput } from '@/components/ui'
import type { CalendarCategory, DayKey, ID, Todo, Weekday } from '@/db/types'
import { cn } from '@/lib/cn'
import { parseDay, WEEKDAY_LETTER, weekdayOf } from '@/lib/dates'
import { minutesToTime, timeToMinutes } from '@/lib/time'
import type { EventInput, Scope } from './api'
import { DEFAULT_EVENT_COLOR, eventColor } from './colors'
import {
  type EventDraft,
  eventWhen,
  longDate,
  type RepeatOption,
  repeatFromOption,
  repeatOption,
} from './events'
import type { Occurrence } from './layout'
import { describeRepeat, NO_REPEAT, type Repeat, weekdayName } from './recurrence'

/** Dettaglio di un evento (come il popover di Google Calendar). */
export function EventDetail({
  occurrence,
  repeat,
  todo,
  categories,
  onClose,
  onEdit,
  onDelete,
  onToggleTodo,
}: {
  occurrence: Occurrence | null
  repeat: Repeat
  todo?: Todo
  categories: Map<ID, CalendarCategory>
  onClose: () => void
  onEdit: (o: Occurrence) => void
  onDelete: (o: Occurrence) => void
  onToggleTodo: (t: Todo) => void
}) {
  if (!occurrence) return null
  const event = occurrence.event
  const color = eventColor(event, categories)
  const cat = event.categoryId ? categories.get(event.categoryId) : undefined
  const done = todo?.status === 'done'
  return (
    <Sheet open onClose={onClose} size="sm">
      <div className="-mt-1 mb-2 flex justify-end gap-1">
        <IconButton label="Modifica" size="sm" variant="ghost" onClick={() => onEdit(occurrence)}>
          <Pencil className="size-4" />
        </IconButton>
        <IconButton label="Elimina" size="sm" variant="ghost" onClick={() => onDelete(occurrence)}>
          <Trash2 className="size-4" />
        </IconButton>
      </div>
      <div className="flex gap-4">
        <span className="mt-1.5 size-4 shrink-0 rounded" style={{ background: color }} />
        <div className="min-w-0">
          <h2
            className={cn(
              'text-xl leading-tight font-semibold break-words',
              done && 'line-through opacity-70',
            )}
          >
            {event.title}
          </h2>
          <p className="mt-1 text-sm text-muted first-letter:uppercase">
            {eventWhen({ ...occurrence, allDay: event.allDay })}
          </p>
          {repeat.freq !== 'NONE' && (
            <p className="mt-0.5 flex items-center gap-1.5 text-sm text-muted">
              <RepeatIcon className="size-3.5" aria-hidden />
              {describeRepeat(repeat, occurrence.start)}
            </p>
          )}
        </div>
      </div>
      {todo && (
        <button
          type="button"
          role="checkbox"
          aria-checked={done}
          onClick={() => onToggleTodo(todo)}
          className="mt-4 flex w-full items-center gap-4 rounded-xl text-left text-sm"
        >
          <ListChecks className="size-4 shrink-0 text-muted" />
          <span className="flex-1">To-do {done ? 'completata' : 'da fare'}</span>
          <span
            className={cn(
              'flex size-6 items-center justify-center rounded-full border-2',
              done ? 'border-success bg-success text-white' : 'border-border',
            )}
          >
            {done && <Check className="size-3.5" strokeWidth={3} />}
          </span>
        </button>
      )}
      {event.workoutSessionId && (
        <Link
          to={`/fitness?sessione=${event.workoutSessionId}`}
          className="mt-4 flex min-h-10 items-center gap-4 text-sm font-semibold text-accent"
        >
          <Dumbbell className="size-4 shrink-0 text-muted" />
          Apri l'allenamento
        </Link>
      )}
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

const SCOPES: { id: Scope; label: string }[] = [
  { id: 'this', label: 'Questo evento' },
  { id: 'following', label: 'Questo evento e i successivi' },
  { id: 'all', label: 'Tutti gli eventi' },
]

/** "Modifica/Elimina evento ricorrente": solo questo / questo e successivi / tutti. */
export function ScopeDialog({
  request,
  onClose,
}: {
  request: { title: string; allowThis: boolean; resolve: (s: Scope | null) => void } | null
  onClose: () => void
}) {
  if (!request) return null
  return (
    <ScopeDialogInner key={request.title + request.allowThis} request={request} onClose={onClose} />
  )
}

function ScopeDialogInner({
  request,
  onClose,
}: {
  request: { title: string; allowThis: boolean; resolve: (s: Scope | null) => void }
  onClose: () => void
}) {
  const options = SCOPES.filter((s) => request.allowThis || s.id !== 'this')
  const [scope, setScope] = useState<Scope>(options[0].id)
  const finish = (s: Scope | null) => {
    request.resolve(s)
    onClose()
  }
  return (
    <Sheet open onClose={() => finish(null)} title={request.title} placement="center" size="sm">
      <div role="radiogroup" className="flex flex-col gap-1">
        {options.map((o) => (
          <label
            key={o.id}
            className="flex min-h-11 cursor-pointer items-center gap-3 rounded-xl px-1 text-sm"
          >
            <input
              type="radio"
              name="scope"
              checked={scope === o.id}
              onChange={() => setScope(o.id)}
              className="size-4.5 accent-[var(--ul-calendario)]"
            />
            {o.label}
          </label>
        ))}
      </div>
      <div className="mt-5 flex justify-end gap-2">
        <Button variant="secondary" size="sm" onClick={() => finish(null)}>
          Annulla
        </Button>
        <Button size="sm" onClick={() => finish(scope)}>
          OK
        </Button>
      </div>
    </Sheet>
  )
}

/** Campo data con il nome del giorno ("giovedì 10 dicembre 2026") e il calendario nativo. */
export function DateInput({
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

/** Chip delle categorie (anche "Nessuna"). */
export function CategoryChips({
  categories,
  value,
  onChange,
  small,
}: {
  categories: CalendarCategory[]
  value: ID | null
  onChange: (id: ID | null) => void
  small?: boolean
}) {
  return (
    <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Categoria">
      {[{ id: null as ID | null, name: 'Nessuna', color: DEFAULT_EVENT_COLOR }, ...categories].map(
        (c) => (
          <button
            key={c.id ?? 'none'}
            type="button"
            role="radio"
            aria-checked={value === c.id}
            onClick={() => onChange(c.id)}
            className={cn(
              'flex items-center gap-2 rounded-full border px-3 text-sm transition',
              small ? 'min-h-8' : 'min-h-9',
              value === c.id ? 'border-text bg-surface font-semibold' : 'border-border text-muted',
            )}
          >
            <span className="size-3 rounded-full" style={{ background: c.color }} />
            {c.name}
          </button>
        ),
      )}
    </div>
  )
}

const REPEAT_OPTIONS: RepeatOption[] = ['none', 'daily', 'weekly', 'weekdays', 'monthly', 'custom']

function optionLabel(opt: RepeatOption, day: DayKey) {
  if (opt === 'custom') return 'Giorni specifici…'
  return describeRepeat(repeatFromOption(opt, day, [], null), parseDay(day))
}

/** Form di creazione/modifica evento. Il salvataggio lo fa la pagina (può chiedere l'ambito). */
export function EventForm({
  draft,
  categories,
  onClose,
  onSubmit,
}: {
  draft: EventDraft | null
  categories: CalendarCategory[]
  onClose: () => void
  onSubmit: (input: EventInput, draft: EventDraft) => Promise<boolean>
}) {
  if (!draft) return null
  return (
    <EventFormInner
      key={
        draft.target
          ? `${draft.target.event.id}@${draft.target.start.toISOString()}`
          : `${draft.day}-${draft.startTime}`
      }
      draft={draft}
      categories={categories}
      onClose={onClose}
      onSubmit={onSubmit}
    />
  )
}

function EventFormInner({
  draft,
  categories,
  onClose,
  onSubmit,
}: {
  draft: EventDraft
  categories: CalendarCategory[]
  onClose: () => void
  onSubmit: (input: EventInput, draft: EventDraft) => Promise<boolean>
}) {
  const [v, setV] = useState<EventInput>(draft)
  const [opt, setOpt] = useState<RepeatOption>(repeatOption(draft.repeat, draft.day))
  const [custom, setCustom] = useState<Weekday[]>(
    draft.repeat.byDay.length ? draft.repeat.byDay : [weekdayOf(draft.day)],
  )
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
      const repeat = repeatFromOption(opt, v.day, custom, (draft.initialRepeat ?? NO_REPEAT).until)
      if (await onSubmit({ ...v, repeat }, draft)) onClose()
    } finally {
      setSaving(false)
    }
  }

  return (
    <Sheet
      open
      onClose={onClose}
      title={draft.target ? 'Modifica evento' : 'Nuovo evento'}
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
          <RepeatIcon className="mt-3 size-5 shrink-0 text-muted" />
          <div className="flex min-w-0 flex-1 flex-col gap-2">
            <label className="relative">
              <span className="sr-only">Ripeti</span>
              <select
                value={opt}
                onChange={(e) => setOpt(e.target.value as RepeatOption)}
                className="min-h-11 w-full cursor-pointer appearance-none rounded-2xl bg-surface-muted px-4 text-sm font-medium"
              >
                {REPEAT_OPTIONS.map((o) => (
                  <option key={o} value={o}>
                    {optionLabel(o, v.day)}
                  </option>
                ))}
              </select>
            </label>
            {opt === 'custom' && (
              <div className="flex gap-1.5" role="group" aria-label="Giorni della settimana">
                {([1, 2, 3, 4, 5, 6, 7] as Weekday[]).map((d) => {
                  const on = custom.includes(d)
                  return (
                    <button
                      key={d}
                      type="button"
                      aria-pressed={on}
                      aria-label={weekdayName(d)}
                      onClick={() =>
                        setCustom((c) =>
                          on ? (c.length > 1 ? c.filter((x) => x !== d) : c) : [...c, d].sort(),
                        )
                      }
                      className={cn(
                        'flex size-9 items-center justify-center rounded-full text-xs font-semibold transition',
                        on ? 'bg-calendario text-white' : 'bg-surface-muted text-muted',
                      )}
                    >
                      {WEEKDAY_LETTER[d]}
                    </button>
                  )
                })}
              </div>
            )}
          </div>
        </div>

        <div className="flex gap-3">
          <Tag className="mt-2 size-5 shrink-0 text-muted" />
          <CategoryChips
            categories={categories}
            value={v.categoryId}
            onChange={(categoryId) => set({ categoryId })}
          />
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
