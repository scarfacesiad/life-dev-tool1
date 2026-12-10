import { useState } from 'react'
import { CalendarDays, Trash2, X } from 'lucide-react'
import { Button, DateField, Sheet, TextField, TimeInput, useToast } from '@/components/ui'
import { setSetting } from '@/db/settings'
import type { DayKey, WeightEntry } from '@/db/types'
import { formatDate, formatTime } from '@/lib/dates'
import { formatNumber, parseDecimal } from '@/lib/numbers'
import { useToday } from '@/lib/useToday'
import { deleteWeight, restoreWeight, saveWeight } from './api'
import { formatKg, formatKgDiff } from './stats'

/** Foglio "Aggiungi peso" / "Modifica pesata". */
export function WeightForm({
  open,
  onClose,
  entry,
  previousKg,
}: {
  open: boolean
  onClose: () => void
  entry?: WeightEntry
  /** Ultimo peso noto (per l'anteprima della differenza). */
  previousKg: number | null
}) {
  return (
    <Sheet open={open} onClose={onClose} title={entry ? 'Modifica pesata' : 'Aggiungi peso'}>
      {open && (
        <Body key={entry?.id ?? 'new'} entry={entry} previousKg={previousKg} onDone={onClose} />
      )}
    </Sheet>
  )
}

function Body({
  entry,
  previousKg,
  onDone,
}: {
  entry?: WeightEntry
  previousKg: number | null
  onDone: () => void
}) {
  const today = useToday()
  const toast = useToast()
  const [day, setDay] = useState<DayKey>(entry?.day ?? today)
  const [kg, setKg] = useState(entry ? formatNumber(entry.kg, 2) : '')
  const [time, setTime] = useState(entry ? formatTime(entry.at) : '')
  const [error, setError] = useState<string | null>(null)

  const value = parseDecimal(kg)
  const diff = value != null && previousKg != null && !entry ? value - previousKg : null

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (value == null || value < 30 || value > 300)
      return setError('Inserisci il peso in kg (es. 82,4).')
    await saveWeight({ day, kg: value, time: time || undefined }, entry)
    toast.show(entry ? 'Pesata aggiornata' : `Peso salvato: ${formatKg(value, 2)}`, {
      kind: 'success',
    })
    onDone()
  }

  const remove = async () => {
    if (!entry) return
    await deleteWeight(entry)
    toast.show('Pesata eliminata', {
      action: { label: 'Annulla', onClick: () => restoreWeight(entry) },
    })
    onDone()
  }

  return (
    <form onSubmit={submit} className="grid gap-5">
      <DateField value={day} today={today} max={today} onChange={setDay} />

      <div className="grid grid-cols-[1fr_auto] items-start gap-3">
        <TextField
          label="Peso"
          inputMode="decimal"
          autoFocus
          placeholder={previousKg != null ? formatNumber(previousKg, 1) : '82,4'}
          suffix="kg"
          value={kg}
          onChange={(e) => {
            setKg(e.target.value)
            setError(null)
          }}
          className="[&_input]:text-2xl [&_input]:font-bold"
        />
        <TimeInput
          label="Ora"
          value={time}
          onChange={setTime}
          placeholder="adesso"
          inputClassName="w-24"
        />
      </div>

      {diff != null && (
        <div className="flex items-center justify-between rounded-2xl bg-surface px-4 py-3 text-sm">
          <span className="text-muted">Rispetto all’ultima pesata</span>
          <span
            className={
              diff < -0.05
                ? 'font-semibold text-success'
                : diff > 0.05
                  ? 'font-semibold text-danger'
                  : 'font-semibold'
            }
          >
            {formatKgDiff(diff)}
          </span>
        </div>
      )}
      <p className="-mt-2 text-xs text-muted">
        Meglio al mattino, sempre nelle stesse condizioni. Se ti pesi più volte nello stesso giorno,
        vale l’ultima pesata.
      </p>

      {error && <p className="text-sm text-danger">{error}</p>}
      <div className="flex gap-3">
        {entry && (
          <Button variant="secondary" icon={<Trash2 className="size-4" />} onClick={remove}>
            Elimina
          </Button>
        )}
        <Button type="submit" size="lg" className="flex-1">
          {entry ? 'Salva modifiche' : 'Salva peso'}
        </Button>
      </div>
    </form>
  )
}

/** Foglio del peso obiettivo: lo stesso del profilo in Alimentazione (`settings.nutrition`). */
export function GoalWeightSheet({
  open,
  onClose,
  goalKg,
  goalDate,
}: {
  open: boolean
  onClose: () => void
  goalKg: number | null
  goalDate: DayKey | null
}) {
  return (
    <Sheet open={open} onClose={onClose} title="Peso obiettivo" size="sm">
      {open && <GoalBody goalKg={goalKg} goalDate={goalDate} onDone={onClose} />}
    </Sheet>
  )
}

function GoalBody({
  goalKg,
  goalDate,
  onDone,
}: {
  goalKg: number | null
  goalDate: DayKey | null
  onDone: () => void
}) {
  const today = useToday()
  const toast = useToast()
  const [kg, setKg] = useState(goalKg != null ? formatNumber(goalKg, 1) : '')
  const [date, setDate] = useState<DayKey | null>(goalDate)
  const [error, setError] = useState<string | null>(null)

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    const v = kg.trim() ? parseDecimal(kg) : null
    if (kg.trim() && (v == null || v < 30 || v > 300))
      return setError('Controlla il peso obiettivo (in kg, es. 75).')
    await setSetting('nutrition', {
      goalWeightKg: v == null ? null : Math.round(v * 10) / 10,
      goalDate: v == null ? null : date,
    })
    toast.show(v == null ? 'Peso obiettivo tolto' : `Peso obiettivo: ${formatKg(v)}`, {
      kind: 'success',
    })
    onDone()
  }

  return (
    <form onSubmit={submit} className="grid gap-5">
      <TextField
        label="Peso da raggiungere"
        inputMode="decimal"
        autoFocus
        placeholder="75"
        suffix="kg"
        value={kg}
        onChange={(e) => {
          setKg(e.target.value)
          setError(null)
        }}
        className="[&_input]:text-2xl [&_input]:font-bold"
      />
      <div className="grid gap-1.5">
        <span className="text-sm font-medium text-muted">Entro (facoltativo)</span>
        <div className="flex items-center gap-2">
          <label className="relative flex min-h-11 flex-1 cursor-pointer items-center gap-2 rounded-2xl border border-border bg-surface px-4 text-sm">
            <CalendarDays className="size-4 text-muted" aria-hidden />
            {date ? formatDate(date) : <span className="text-muted">Nessuna data</span>}
            <input
              type="date"
              aria-label="Data obiettivo"
              min={today}
              value={date ?? ''}
              onChange={(e) => setDate(e.target.value || null)}
              className="absolute inset-0 cursor-pointer opacity-0"
            />
          </label>
          {date && (
            <Button
              variant="ghost"
              size="sm"
              icon={<X className="size-4" />}
              onClick={() => setDate(null)}
            >
              Togli
            </Button>
          )}
        </div>
      </div>
      <p className="text-xs text-muted">
        È lo stesso peso obiettivo del profilo in Alimentazione: lo usano la linea tratteggiata del
        grafico e il calcolo delle calorie.
      </p>
      {error && <p className="text-sm text-danger">{error}</p>}
      <Button type="submit" size="lg">
        Salva
      </Button>
    </form>
  )
}
