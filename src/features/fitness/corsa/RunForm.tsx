import { useState } from 'react'
import { Gauge, Trash2 } from 'lucide-react'
import { Button, DateField, Sheet, TextArea, TextField, useToast } from '@/components/ui'
import type { Run } from '@/db/types'
import { formatNumber, parseDecimal } from '@/lib/numbers'
import { useToday } from '@/lib/useToday'
import { deleteRun, restoreRun, saveRun } from './api'
import {
  durationFromParts,
  durationToParts,
  formatKm,
  formatPace,
  formatRunDuration,
  plausiblePace,
} from './stats'

export function RunForm({ open, onClose, run }: { open: boolean; onClose: () => void; run?: Run }) {
  return (
    <Sheet open={open} onClose={onClose} title={run ? 'Modifica corsa' : 'Aggiungi corsa'}>
      {open && <Body key={run?.id ?? 'new'} run={run} onDone={onClose} />}
    </Sheet>
  )
}

const partClass =
  'w-full min-h-12 rounded-2xl border border-border bg-surface px-3 text-center text-xl font-bold tabular-nums outline-none transition placeholder:font-normal placeholder:text-muted/60 focus:border-accent focus:ring-2 focus:ring-accent/25'

function Body({ run, onDone }: { run?: Run; onDone: () => void }) {
  const today = useToday()
  const toast = useToast()
  const [day, setDay] = useState(run?.day ?? today)
  const [km, setKm] = useState(run ? formatNumber(run.km, 2) : '')
  const initial = durationToParts(run?.durationSec ?? null)
  const [h, setH] = useState(initial[0])
  const [m, setM] = useState(initial[1])
  const [s, setS] = useState(initial[2])
  const [notes, setNotes] = useState(run?.notes ?? '')
  const [error, setError] = useState<string | null>(null)

  const kmValue = parseDecimal(km)
  const duration = durationFromParts(h, m, s)
  const pace =
    kmValue && kmValue > 0 && duration && Number.isFinite(duration) ? duration / kmValue : null

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (kmValue == null || kmValue <= 0 || kmValue > 300)
      return setError('Inserisci i km percorsi (es. 5,3).')
    if (duration != null && (Number.isNaN(duration) || duration <= 0))
      return setError('Controlla la durata: minuti e secondi vanno da 0 a 59.')
    if (pace != null && !plausiblePace(pace))
      return setError(
        `Il passo risulterebbe ${formatPace(pace)}: controlla km e durata (ore, minuti, secondi).`,
      )
    const km3 = Math.round(kmValue * 1000) / 1000
    await saveRun({ day, km: km3, durationSec: duration, notes }, run)
    toast.show(
      run
        ? 'Corsa aggiornata'
        : `Corsa salvata: ${formatKm(km3)}${pace ? ` · ${formatPace(pace)}` : ''}`,
      { kind: 'success' },
    )
    onDone()
  }

  const remove = async () => {
    if (!run) return
    await deleteRun(run)
    toast.show('Corsa eliminata', {
      action: { label: 'Annulla', onClick: () => restoreRun(run) },
    })
    onDone()
  }

  const part = (label: string, value: string, set: (v: string) => void, placeholder: string) => (
    <label className="flex flex-1 flex-col items-center gap-1">
      <input
        inputMode="numeric"
        aria-label={label}
        value={value}
        placeholder={placeholder}
        maxLength={2}
        onChange={(e) => {
          set(e.target.value.replace(/\D/g, ''))
          setError(null)
        }}
        className={partClass}
      />
      <span className="text-xs text-muted">{label}</span>
    </label>
  )

  return (
    <form onSubmit={submit} className="grid gap-5">
      <DateField value={day} today={today} max={today} onChange={setDay} />

      <TextField
        label="Km percorsi"
        inputMode="decimal"
        autoFocus
        placeholder="5,3"
        suffix="km"
        value={km}
        onChange={(e) => {
          setKm(e.target.value)
          setError(null)
        }}
        className="[&_input]:text-2xl [&_input]:font-bold"
      />

      <fieldset>
        <legend className="mb-1.5 text-sm font-medium text-muted">Durata (facoltativa)</legend>
        <div className="flex items-start gap-2">
          {part('Ore', h, setH, '0')}
          <span className="pt-3 text-xl font-bold text-muted">:</span>
          {part('Minuti', m, setM, '00')}
          <span className="pt-3 text-xl font-bold text-muted">:</span>
          {part('Secondi', s, setS, '00')}
        </div>
      </fieldset>

      <div className="flex items-center justify-between rounded-2xl bg-surface px-4 py-3">
        <span className="flex items-center gap-1.5 text-sm text-muted">
          <Gauge className="size-4" /> Passo medio
        </span>
        <span className="text-right">
          <span className="text-2xl font-bold tabular-nums">{formatPace(pace)}</span>
          {pace == null ? (
            <span className="block text-xs text-muted">serve la durata</span>
          ) : (
            duration && (
              <span className="block text-xs text-muted">in {formatRunDuration(duration)}</span>
            )
          )}
        </span>
      </div>

      <TextArea
        label="Note (facoltative)"
        rows={2}
        value={notes}
        placeholder="Percorso, sensazioni…"
        onChange={(e) => setNotes(e.target.value)}
      />

      {error && <p className="text-sm text-danger">{error}</p>}
      <div className="flex gap-3">
        {run && (
          <Button variant="secondary" icon={<Trash2 className="size-4" />} onClick={remove}>
            Elimina
          </Button>
        )}
        <Button type="submit" size="lg" className="flex-1">
          {run ? 'Salva modifiche' : 'Salva corsa'}
        </Button>
      </div>
    </form>
  )
}
