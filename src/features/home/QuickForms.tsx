import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Button, EmptyState, SegmentedControl, Sheet, TextField, useToast } from '@/components/ui'
import { useLiveMaybe } from '@/db/hooks'
import { addDaysKey } from '@/lib/dates'
import { useToday } from '@/lib/useToday'
import { useAddictions, useDayTotals } from '@/features/personale/dipendenze/api'
import { addTodo } from '@/features/personale/todo/api'
import { TransactionForm } from '@/features/money/TransactionForm'
import { NightForm } from '@/features/sonno/NightForm'
import { getNight } from '@/features/sonno/api'
import { WeightForm } from '@/features/fitness/peso/WeightForm'
import { AddFoodSheet } from '@/features/fitness/alimentazione/FoodSheets'
import { useLatestWeight } from '@/features/fitness/alimentazione/api'
import { mealForHour } from '@/features/fitness/alimentazione/stats'
import { AddictionRow } from './AddictionRow'

export type QuickAddKind = 'spesa' | 'entrata' | 'dipendenza' | 'todo' | 'sonno' | 'pasto' | 'peso'

/** Il form giusto per ogni voce del "+" (montato solo quando serve). */
export function QuickForm({ kind, onClose }: { kind: QuickAddKind; onClose: () => void }) {
  switch (kind) {
    case 'spesa':
      return <TransactionForm open onClose={onClose} initialType="expense" />
    case 'entrata':
      return <TransactionForm open onClose={onClose} initialType="income" />
    case 'dipendenza':
      return <AddictionsSheet onClose={onClose} />
    case 'todo':
      return <TodoSheet onClose={onClose} />
    case 'sonno':
      return <SleepQuick onClose={onClose} />
    case 'pasto':
      return <MealQuick onClose={onClose} />
    case 'peso':
      return <WeightQuick onClose={onClose} />
  }
}

function AddictionsSheet({ onClose }: { onClose: () => void }) {
  const today = useToday()
  const addictions = useAddictions()
  const totals = useDayTotals(today)
  const navigate = useNavigate()
  return (
    <Sheet open onClose={onClose} title="Dipendenze di oggi">
      {addictions.length ? (
        <div className="grid grid-cols-1 gap-2">
          {addictions.map((a) => (
            <AddictionRow key={a.id} addiction={a} total={totals[a.id] ?? 0} day={today} />
          ))}
        </div>
      ) : (
        <EmptyState
          title="Nessuna dipendenza"
          description="Aggiungi quello che vuoi tenere sotto controllo."
          actionLabel="Vai a Personale"
          onAction={() => {
            onClose()
            navigate('/personale')
          }}
        />
      )}
    </Sheet>
  )
}

function TodoSheet({ onClose }: { onClose: () => void }) {
  const today = useToday()
  const toast = useToast()
  const [title, setTitle] = useState('')
  const [when, setWhen] = useState<'oggi' | 'domani'>('oggi')

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!title.trim()) return
    await addTodo(when === 'oggi' ? today : addDaysKey(today, 1), title)
    toast.show(`To-do aggiunta a ${when}`, { kind: 'success' })
    onClose()
  }

  return (
    <Sheet open onClose={onClose} title="Nuova to-do" size="sm">
      <form onSubmit={submit} className="grid gap-4">
        <TextField
          label="Cosa devi fare?"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Es. Chiamare il dentista"
          autoFocus
          enterKeyHint="done"
        />
        <SegmentedControl
          ariaLabel="Giorno"
          className="w-full"
          value={when}
          onChange={setWhen}
          options={[
            { value: 'oggi', label: 'Oggi' },
            { value: 'domani', label: 'Domani' },
          ]}
        />
        <Button type="submit" size="lg" block disabled={!title.trim()}>
          Aggiungi
        </Button>
      </form>
    </Sheet>
  )
}

/** Sonno: se la notte di oggi c'è già, si apre in modifica. */
function SleepQuick({ onClose }: { onClose: () => void }) {
  const today = useToday()
  const night = useLiveMaybe(async () => (await getNight(today)) ?? null, [today])
  if (night === undefined) return null
  return <NightForm open onClose={onClose} entry={night ?? undefined} initialDay={today} />
}

function MealQuick({ onClose }: { onClose: () => void }) {
  const today = useToday()
  const [meal] = useState(() => mealForHour(new Date().getHours()))
  return <AddFoodSheet open day={today} meal={meal} onClose={onClose} />
}

function WeightQuick({ onClose }: { onClose: () => void }) {
  const latest = useLatestWeight()
  if (latest === undefined) return null
  return <WeightForm open onClose={onClose} previousKg={latest?.kg ?? null} />
}
