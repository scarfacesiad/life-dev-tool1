import { useState } from 'react'
import { ChevronLeft, ChevronRight, Plus, Trash2 } from 'lucide-react'
import { Button, IconButton, Sheet, TextField, TimeInput } from '@/components/ui'
import { repos } from '@/db/repo'
import type { Addiction, AddictionEvent } from '@/db/types'
import { addDaysKey, dayTimeToDate, formatTime, logicalDay, relativeDayLabel } from '@/lib/dates'
import { useToday } from '@/lib/useToday'
import { addEvent, formatAmount, useDayEvents } from './api'

/** Storico modificabile di una dipendenza, giorno per giorno. */
export function HistorySheet({ addiction, onClose }: { addiction: Addiction | null; onClose: () => void }) {
  const today = useToday()
  const [day, setDay] = useState(today)
  const events = useDayEvents(addiction?.id ?? null, day)
  const total = events.reduce((s, e) => s + e.amount, 0)
  const [newTime, setNewTime] = useState('')
  const [newMinutes, setNewMinutes] = useState('15')

  if (!addiction) return null
  const isTime = addiction.kind === 'time'

  const add = async () => {
    const time = newTime || formatTime(new Date())
    const at = dayTimeToDate(day, time)
    const amount = isTime ? Math.max(1, Number(newMinutes) || 0) : 1
    await addEvent(addiction.id, amount, at, 'manual')
    setNewTime('')
  }

  return (
    <Sheet
      open
      onClose={() => {
        setDay(today)
        onClose()
      }}
      title={`${addiction.emoji} ${addiction.name} — storico`}
    >
      <div className="mb-4 flex items-center justify-between rounded-full bg-surface p-1">
        <IconButton label="Giorno precedente" variant="ghost" onClick={() => setDay(addDaysKey(day, -1))}>
          <ChevronLeft className="size-5" />
        </IconButton>
        <div className="text-center">
          <div className="font-semibold capitalize">{relativeDayLabel(day, today)}</div>
          <div className="text-xs text-muted">Totale: {formatAmount(addiction, total)}</div>
        </div>
        <IconButton
          label="Giorno successivo"
          variant="ghost"
          disabled={day >= today}
          onClick={() => setDay(addDaysKey(day, 1))}
        >
          <ChevronRight className="size-5" />
        </IconButton>
      </div>

      {events.length === 0 ? (
        <p className="py-6 text-center text-sm text-muted">Nessuna registrazione in questo giorno.</p>
      ) : (
        <ul className="divide-y divide-border rounded-3xl bg-surface px-4">
          {events.map((e) => (
            <EventRow key={e.id} event={e} addiction={addiction} />
          ))}
        </ul>
      )}

      <div className="mt-5 rounded-3xl bg-surface-muted p-4">
        <p className="mb-3 text-sm font-semibold">Aggiungi a mano</p>
        <div className="flex items-end gap-3">
          <TimeInput label="Ora" value={newTime} onChange={setNewTime} className="flex-1" />
          {isTime && (
            <TextField
              label="Minuti"
              inputMode="numeric"
              value={newMinutes}
              onChange={(e) => setNewMinutes(e.target.value)}
              className="w-24"
            />
          )}
          <Button icon={<Plus className="size-4" />} onClick={add}>
            Aggiungi
          </Button>
        </div>
        <p className="mt-2 text-xs text-muted">Senza ora usa l'ora attuale. Gli orari prima delle 04:00 contano per questo giorno.</p>
      </div>
    </Sheet>
  )
}

function EventRow({ event, addiction }: { event: AddictionEvent; addiction: Addiction }) {
  const isTime = addiction.kind === 'time'
  const update = async (time: string) => {
    if (!time) return
    const at = dayTimeToDate(event.day, time)
    await repos.addictionEvents.update(event.id, { at: at.toISOString(), day: logicalDay(at) })
  }
  return (
    <li className="flex min-h-14 items-center gap-3">
      <TimeInput
        ariaLabel="Orario"
        value={formatTime(event.at)}
        onChange={update}
        allowEmpty={false}
        className="w-24"
        inputClassName="border-transparent bg-transparent px-2 focus:bg-surface-muted"
      />
      <span className="flex-1 text-sm text-muted">
        {isTime ? (
          <span className="inline-flex items-center gap-1">
            <input
              aria-label="Minuti"
              inputMode="numeric"
              defaultValue={event.amount}
              onBlur={(e) => {
                const v = Number(e.target.value)
                if (v > 0) repos.addictionEvents.update(event.id, { amount: Math.round(v) })
              }}
              className="min-h-11 w-14 rounded-xl bg-surface-muted px-2 text-center text-text outline-none"
            />
            min
          </span>
        ) : event.source === 'manual' ? (
          'aggiunta a mano'
        ) : (
          '+1'
        )}
      </span>
      <IconButton label="Elimina" variant="ghost" size="sm" onClick={() => repos.addictionEvents.remove(event.id)}>
        <Trash2 className="size-4 text-danger" />
      </IconButton>
    </li>
  )
}
