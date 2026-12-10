import { Pencil } from 'lucide-react'
import { Button, Sheet } from '@/components/ui'
import type { Checkin, DayKey } from '@/db/types'
import { formatTime, relativeDayLabel } from '@/lib/dates'
import { useCheckinQuestions } from './api'
import { canCheckin, formatAnswer } from './logic'

/** Foglio con tutte le risposte di un check-in (+ "Modifica" se il giorno è ancora modificabile). */
export function AnswersSheet({
  checkin,
  today,
  now,
  onClose,
  onEdit,
}: {
  checkin: Checkin | null
  today: DayKey
  now: number
  onClose: () => void
  onEdit: (d: DayKey) => void
}) {
  const questions = useCheckinQuestions()
  if (!checkin) return null
  const editable = canCheckin(checkin.day, today, new Date(now))
  return (
    <Sheet
      open
      onClose={onClose}
      title={<span className="first-letter:uppercase">{relativeDayLabel(checkin.day, today)}</span>}
      footer={
        editable ? (
          <Button block icon={<Pencil className="size-4" />} onClick={() => onEdit(checkin.day)}>
            Modifica
          </Button>
        ) : undefined
      }
    >
      <ul className="divide-y divide-border">
        {questions.map((q) => (
          <li key={q.id} className="py-3">
            <div className="text-sm text-muted">{q.text}</div>
            <div className="mt-0.5 font-semibold break-words">
              {formatAnswer(q.type, checkin.answers[q.id])}
            </div>
            {checkin.answers[q.id]?.extraText && (
              <div className="mt-0.5 text-sm break-words">
                <span className="text-muted">{q.extraTextLabel}: </span>
                {checkin.answers[q.id]?.extraText}
              </div>
            )}
          </li>
        ))}
      </ul>
      {checkin.completedAt && (
        <p className="mt-2 text-xs text-muted">Completato alle {formatTime(checkin.completedAt)}</p>
      )}
    </Sheet>
  )
}
