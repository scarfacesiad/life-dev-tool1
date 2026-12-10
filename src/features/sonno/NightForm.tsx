import { useState } from 'react'
import { Moon, Sun, Trash2 } from 'lucide-react'
import {
  Button,
  DateField,
  NumberStepper,
  Sheet,
  TextArea,
  TimeInput,
  useToast,
} from '@/components/ui'
import { setSetting, useSetting } from '@/db/settings'
import type { SleepEntry } from '@/db/types'
import { formatMinutes } from '@/lib/dates'
import { cn } from '@/lib/cn'
import { useToday } from '@/lib/useToday'
import { deleteNight, NightExistsError, restoreNight, saveNight } from './api'
import { bedClock, durationBetween, QUALITY_LABELS, wakeClock } from './stats'

export function NightForm({
  open,
  onClose,
  entry,
  initialDay,
}: {
  open: boolean
  onClose: () => void
  entry?: SleepEntry
  initialDay?: string
}) {
  return (
    <Sheet open={open} onClose={onClose} title={entry ? 'Modifica notte' : 'Registra notte'}>
      {open && (
        <Body key={entry?.id ?? 'new'} entry={entry} initialDay={initialDay} onDone={onClose} />
      )}
    </Sheet>
  )
}

function Body({
  entry,
  initialDay,
  onDone,
}: {
  entry?: SleepEntry
  initialDay?: string
  onDone: () => void
}) {
  const today = useToday()
  const targets = useSetting('sleep')
  const toast = useToast()
  const [day, setDay] = useState(entry?.day ?? initialDay ?? today)
  const [bed, setBed] = useState(entry ? bedClock(entry) : '')
  const [wake, setWake] = useState(entry ? wakeClock(entry) : '')
  const [quality, setQuality] = useState<SleepEntry['quality']>(entry?.quality ?? null)
  const [notes, setNotes] = useState(entry?.notes ?? '')
  const [error, setError] = useState<string | null>(null)

  const bedValue = bed || targets.targetBedtime
  const wakeValue = wake || targets.targetWake
  const duration = durationBetween(bedValue, wakeValue)

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (duration < 30 || duration > 16 * 60)
      return setError('Controlla gli orari: la notte deve durare tra 30 minuti e 16 ore.')
    try {
      await saveNight({ day, bed: bedValue, wake: wakeValue, quality, notes }, entry)
    } catch (err) {
      if (err instanceof NightExistsError)
        return setError('Hai già registrato la notte di questo giorno: modificala dalla lista.')
      throw err
    }
    toast.show(`Notte registrata: ${formatMinutes(duration)}`, { kind: 'success' })
    onDone()
  }

  const remove = async () => {
    if (!entry) return
    await deleteNight(entry)
    toast.show('Notte eliminata', {
      action: { label: 'Annulla', onClick: () => restoreNight(entry) },
    })
    onDone()
  }

  return (
    <form onSubmit={submit} className="grid gap-5">
      <DateField
        label="Giorno della sveglia"
        value={day}
        today={today}
        max={today}
        onChange={(d) => {
          setDay(d)
          setError(null)
        }}
      />
      <div className="grid grid-cols-2 gap-3">
        <TimeInput
          label={
            <span className="flex items-center gap-1.5">
              <Moon className="size-4" /> A letto
            </span>
          }
          value={bed}
          onChange={setBed}
          placeholder={targets.targetBedtime}
          inputClassName="text-2xl font-bold"
        />
        <TimeInput
          label={
            <span className="flex items-center gap-1.5">
              <Sun className="size-4" /> Sveglia
            </span>
          }
          value={wake}
          onChange={setWake}
          placeholder={targets.targetWake}
          inputClassName="text-2xl font-bold"
        />
      </div>
      <div className="flex items-baseline justify-between rounded-2xl bg-surface px-4 py-3">
        <span className="text-sm text-muted">Ore dormite</span>
        <span className="text-2xl font-bold tabular-nums">
          {formatMinutes(duration)}
          {(!bed || !wake) && (
            <span className="ml-2 text-xs font-normal text-muted">orari target</span>
          )}
        </span>
      </div>

      <fieldset>
        <legend className="mb-1.5 text-sm font-medium text-muted">Qualità (facoltativa)</legend>
        <div className="grid grid-cols-5 gap-1.5">
          {[1, 2, 3, 4, 5].map((q) => (
            <button
              key={q}
              type="button"
              aria-pressed={quality === q}
              onClick={() => setQuality(quality === q ? null : (q as SleepEntry['quality']))}
              className={cn(
                'flex min-h-14 flex-col items-center justify-center rounded-2xl bg-surface text-xs text-muted transition',
                'aria-pressed:bg-sonno aria-pressed:text-white',
              )}
            >
              <span className="text-lg font-bold">{q}</span>
              {QUALITY_LABELS[q]}
            </button>
          ))}
        </div>
      </fieldset>

      <TextArea
        label="Note (facoltative)"
        rows={2}
        value={notes}
        onChange={(e) => setNotes(e.target.value)}
      />

      {error && <p className="text-sm text-danger">{error}</p>}
      <div className="flex gap-3">
        {entry && (
          <Button variant="secondary" icon={<Trash2 className="size-4" />} onClick={remove}>
            Elimina
          </Button>
        )}
        <Button type="submit" size="lg" className="flex-1">
          {entry ? 'Salva modifiche' : 'Registra'}
        </Button>
      </div>
    </form>
  )
}

export function TargetsSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Sheet open={open} onClose={onClose} title="Obiettivi di sonno" size="sm">
      <div className="grid gap-5">
        <SleepTargetsFields />
        <Button onClick={onClose} block>
          Fatto
        </Button>
      </div>
    </Sheet>
  )
}

/** Orari e ore di sonno obiettivo (salvati subito): usati nel foglio di Sonno e in Impostazioni. */
export function SleepTargetsFields() {
  const t = useSetting('sleep')
  return (
    <div className="grid gap-5">
      <div className="grid grid-cols-2 gap-3">
        <TimeInput
          label="A letto entro"
          value={t.targetBedtime}
          allowEmpty={false}
          onChange={(v) => v && setSetting('sleep', { targetBedtime: v })}
        />
        <TimeInput
          label="Sveglia alle"
          value={t.targetWake}
          allowEmpty={false}
          onChange={(v) => v && setSetting('sleep', { targetWake: v })}
        />
      </div>
      <div>
        <p className="mb-1.5 text-sm font-medium text-muted">Ore di sonno per notte</p>
        <NumberStepper
          label="Ore di sonno"
          value={t.targetHours}
          min={4}
          max={12}
          step={0.5}
          format={(n) => formatMinutes(n * 60)}
          onChange={(v) => setSetting('sleep', { targetHours: v })}
        />
      </div>
    </div>
  )
}
