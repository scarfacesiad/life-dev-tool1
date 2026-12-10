import { useState } from 'react'
import { Trash2 } from 'lucide-react'
import { Button, NumberStepper, Sheet, TextArea, TextField } from '@/components/ui'
import type { Exercise, Weekday, WorkoutDay, WorkoutPlan } from '@/db/types'
import { cn } from '@/lib/cn'
import { WEEKDAY_LETTER, WEEKDAY_SHORT } from '@/lib/dates'
import { formatNumber, parseDecimal } from '@/lib/numbers'
import { saveDay, saveExercise, type ExerciseInput } from './api'
import { formatRest } from './stats'

const WEEKDAYS: Weekday[] = [1, 2, 3, 4, 5, 6, 7]
const REST_CHOICES = [60, 90, 120, 180]

/** Nome della scheda (nuova o da rinominare). */
export function PlanNameSheet({
  open,
  plan,
  replacing,
  onClose,
  onSave,
}: {
  open: boolean
  plan?: WorkoutPlan
  /** Creando una nuova scheda, quella attiva andrà in archivio. */
  replacing?: boolean
  onClose: () => void
  onSave: (name: string) => void
}) {
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={plan ? 'Rinomina scheda' : 'Nuova scheda'}
      size="sm"
    >
      {open && <PlanNameBody plan={plan} replacing={replacing} onSave={onSave} />}
    </Sheet>
  )
}

function PlanNameBody({
  plan,
  replacing,
  onSave,
}: {
  plan?: WorkoutPlan
  replacing?: boolean
  onSave: (name: string) => void
}) {
  const [name, setName] = useState(plan?.name ?? '')
  return (
    <form
      className="grid gap-4"
      onSubmit={(e) => {
        e.preventDefault()
        onSave(name)
      }}
    >
      <TextField
        label="Nome"
        value={name}
        onChange={(e) => setName(e.target.value)}
        placeholder="Es. Push Pull Legs"
        autoFocus
      />
      {replacing && (
        <p className="text-sm text-muted">
          La scheda attuale andrà in archivio (potrai riattivarla). Lo storico degli allenamenti
          resta.
        </p>
      )}
      <Button type="submit" block>
        {plan ? 'Salva' : 'Crea scheda'}
      </Button>
    </form>
  )
}

/** Giorno della scheda: nome e giorni della settimana. */
export function DayFormSheet({
  open,
  planId,
  day,
  days,
  onClose,
  onDelete,
}: {
  open: boolean
  planId: string
  day?: WorkoutDay
  days: WorkoutDay[]
  onClose: () => void
  onDelete?: () => void
}) {
  return (
    <Sheet open={open} onClose={onClose} title={day ? 'Modifica giorno' : 'Nuovo giorno'}>
      {open && (
        <DayFormBody planId={planId} day={day} days={days} onDone={onClose} onDelete={onDelete} />
      )}
    </Sheet>
  )
}

function DayFormBody({
  planId,
  day,
  days,
  onDone,
  onDelete,
}: {
  planId: string
  day?: WorkoutDay
  days: WorkoutDay[]
  onDone: () => void
  onDelete?: () => void
}) {
  const letter = String.fromCharCode(65 + days.length)
  const [name, setName] = useState(day?.name ?? '')
  const [weekdays, setWeekdays] = useState<Weekday[]>(day?.weekdays ?? [])
  const owner = (w: Weekday) => days.find((d) => d.id !== day?.id && d.weekdays.includes(w))
  const toggle = (w: Weekday) =>
    setWeekdays((all) => (all.includes(w) ? all.filter((x) => x !== w) : [...all, w]))
  const moved = weekdays.map(owner).filter(Boolean) as WorkoutDay[]

  return (
    <form
      className="grid gap-5"
      onSubmit={async (e) => {
        e.preventDefault()
        await saveDay(planId, { name: name.trim() || `Giorno ${letter}`, weekdays }, day)
        onDone()
      }}
    >
      <TextField
        label="Nome"
        value={name}
        onChange={(e) => setName(e.target.value)}
        placeholder={`Es. Giorno ${letter} – Push`}
        autoFocus={!day}
      />
      <div className="grid gap-2">
        <span className="text-sm font-medium text-muted">Giorni della settimana</span>
        <div className="flex flex-wrap gap-2">
          {WEEKDAYS.map((w) => {
            const on = weekdays.includes(w)
            const other = owner(w)
            return (
              <button
                key={w}
                type="button"
                aria-pressed={on}
                aria-label={`${WEEKDAY_SHORT[w]}${other ? ` (ora: ${other.name})` : ''}`}
                onClick={() => toggle(w)}
                className={cn(
                  'relative flex size-11 items-center justify-center rounded-full text-sm font-semibold transition',
                  on ? 'bg-fitness text-white' : 'bg-surface-muted text-muted',
                )}
              >
                {WEEKDAY_LETTER[w]}
                {other && !on && (
                  <span
                    className="absolute top-1 right-1 size-2 rounded-full bg-fitness/60"
                    aria-hidden
                  />
                )}
              </button>
            )
          })}
        </div>
        <p className="text-xs text-muted">
          {moved.length
            ? `Questi giorni passano da "${[...new Set(moved.map((d) => d.name))].join('", "')}" a questo.`
            : 'Il puntino indica un giorno già usato da un altro allenamento. Nessun giorno = da scegliere a mano.'}
        </p>
      </div>
      <div className="flex gap-3">
        {day && onDelete && (
          <Button variant="secondary" icon={<Trash2 className="size-4" />} onClick={onDelete}>
            Elimina
          </Button>
        )}
        <Button type="submit" className="flex-1">
          Salva
        </Button>
      </div>
    </form>
  )
}

/** Esercizio: serie, ripetizioni (o range), kg, recupero, note. */
export function ExerciseFormSheet({
  open,
  dayId,
  exercise,
  suggestions,
  onClose,
  onDelete,
}: {
  open: boolean
  dayId: string
  exercise?: Exercise
  suggestions: string[]
  onClose: () => void
  onDelete?: () => void
}) {
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={exercise ? 'Modifica esercizio' : 'Nuovo esercizio'}
    >
      {open && (
        <ExerciseFormBody
          dayId={dayId}
          exercise={exercise}
          suggestions={suggestions}
          onDone={onClose}
          onDelete={onDelete}
        />
      )}
    </Sheet>
  )
}

const intOf = (s: string) => {
  const n = parseInt(s, 10)
  return Number.isFinite(n) && n > 0 ? n : null
}

function ExerciseFormBody({
  dayId,
  exercise,
  suggestions,
  onDone,
  onDelete,
}: {
  dayId: string
  exercise?: Exercise
  suggestions: string[]
  onDone: () => void
  onDelete?: () => void
}) {
  const [name, setName] = useState(exercise?.name ?? '')
  const [sets, setSets] = useState(exercise?.sets ?? 3)
  const [repsMin, setRepsMin] = useState(String(exercise?.repsMin ?? 8))
  const [repsMax, setRepsMax] = useState(
    exercise && exercise.repsMax !== exercise.repsMin
      ? String(exercise.repsMax)
      : exercise
        ? ''
        : '10',
  )
  const [kg, setKg] = useState(exercise?.weightKg != null ? formatNumber(exercise.weightKg, 2) : '')
  const [rest, setRest] = useState(exercise?.restSec ?? 90)
  const [customRest, setCustomRest] = useState(
    exercise && !REST_CHOICES.includes(exercise.restSec) ? String(exercise.restSec) : '',
  )
  const [notes, setNotes] = useState(exercise?.notes ?? '')
  const [error, setError] = useState<string | null>(null)
  const listId = 'exercise-suggestions'

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    const min = intOf(repsMin)
    const max = repsMax.trim() ? intOf(repsMax) : min
    const weight = kg.trim() ? parseDecimal(kg) : null
    if (!name.trim()) return setError('Scrivi il nome dell’esercizio.')
    if (!min || !max) return setError('Ripetizioni non valide.')
    if (max < min) return setError('Nel range il secondo numero deve essere più grande.')
    if (kg.trim() && (weight == null || weight < 0)) return setError('Carico non valido.')
    const input: ExerciseInput = {
      name,
      sets,
      repsMin: min,
      repsMax: max,
      weightKg: weight == null ? null : Math.round(weight * 100) / 100,
      restSec: rest,
      notes,
    }
    await saveExercise(dayId, input, exercise)
    onDone()
  }

  const others = suggestions.filter((s) => s.toLowerCase() !== name.trim().toLowerCase())

  return (
    <form className="grid gap-5" onSubmit={submit}>
      <TextField
        label="Nome"
        value={name}
        onChange={(e) => setName(e.target.value)}
        placeholder="Es. Panca piana"
        list={listId}
        autoFocus={!exercise}
        autoComplete="off"
      />
      <datalist id={listId}>
        {others.map((s) => (
          <option key={s} value={s} />
        ))}
      </datalist>

      <div className="flex flex-wrap items-end gap-x-6 gap-y-4">
        <div className="grid gap-1.5">
          <span className="text-sm font-medium text-muted">Serie</span>
          <NumberStepper label="Serie" value={sets} onChange={setSets} min={1} max={20} />
        </div>
        <div className="grid gap-1.5">
          <span className="text-sm font-medium text-muted">Ripetizioni (o range)</span>
          <div className="flex items-center gap-2">
            <input
              aria-label="Ripetizioni minime"
              inputMode="numeric"
              value={repsMin}
              onChange={(e) => setRepsMin(e.target.value.replace(/\D/g, ''))}
              className="h-11 w-16 rounded-2xl border border-border bg-surface text-center font-semibold outline-none focus:border-accent"
            />
            <span className="text-muted">–</span>
            <input
              aria-label="Ripetizioni massime (facoltativo)"
              inputMode="numeric"
              value={repsMax}
              placeholder="max"
              onChange={(e) => setRepsMax(e.target.value.replace(/\D/g, ''))}
              className="h-11 w-16 rounded-2xl border border-border bg-surface text-center font-semibold outline-none placeholder:font-normal placeholder:text-muted/70 focus:border-accent"
            />
          </div>
        </div>
      </div>

      <TextField
        label="Carico di partenza"
        hint="Dalla seconda volta si usano kg e ripetizioni dell’ultima sessione."
        inputMode="decimal"
        value={kg}
        onChange={(e) => setKg(e.target.value)}
        placeholder="Corpo libero"
        suffix="kg"
        className="max-w-60"
      />

      <div className="grid gap-2">
        <span className="text-sm font-medium text-muted">Recupero</span>
        <div className="flex flex-wrap items-center gap-2">
          {REST_CHOICES.map((s) => (
            <button
              key={s}
              type="button"
              aria-pressed={rest === s && !customRest}
              onClick={() => {
                setRest(s)
                setCustomRest('')
              }}
              className="min-h-10 rounded-full bg-surface-muted px-4 text-sm font-medium text-muted transition aria-pressed:bg-surface-strong aria-pressed:text-on-strong"
            >
              {formatRest(s)}
            </button>
          ))}
          <label className="flex items-center gap-2 text-sm text-muted">
            <input
              aria-label="Recupero personalizzato in secondi"
              inputMode="numeric"
              value={customRest}
              placeholder="altro"
              onChange={(e) => {
                const v = e.target.value.replace(/\D/g, '')
                setCustomRest(v)
                const n = parseInt(v, 10)
                if (Number.isFinite(n)) setRest(Math.min(n, 900))
              }}
              className={cn(
                'h-10 w-20 rounded-full border border-border bg-surface text-center font-medium text-text outline-none focus:border-accent',
                customRest && 'border-surface-strong',
              )}
            />
            s
          </label>
        </div>
      </div>

      <TextArea
        label="Note / tecnica"
        value={notes}
        onChange={(e) => setNotes(e.target.value)}
        rows={2}
        placeholder="Es. scapole addotte, 2 secondi in discesa"
      />

      {error && <p className="text-sm text-danger">{error}</p>}

      <div className="flex gap-3">
        {exercise && onDelete && (
          <Button variant="secondary" icon={<Trash2 className="size-4" />} onClick={onDelete}>
            Elimina
          </Button>
        )}
        <Button type="submit" className="flex-1">
          Salva
        </Button>
      </div>
    </form>
  )
}
