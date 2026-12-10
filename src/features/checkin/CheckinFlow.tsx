import { useEffect, useRef, useState } from 'react'
import { ArrowLeft, Flame, X } from 'lucide-react'
import { Button, Card, IconButton, TextField, useToast } from '@/components/ui'
import type { Checkin, CheckinAnswer, CheckinQuestion, DayKey, ID } from '@/db/types'
import { cn } from '@/lib/cn'
import { fireConfetti } from '@/lib/confetti'
import { relativeDayLabel } from '@/lib/dates'
import { useToday } from '@/lib/useToday'
import { AddictionSummary } from './AddictionSummary'
import { AnswerInput } from './AnswerInput'
import { saveCheckin, useDoneDays } from './api'
import { checkinStreak, formatAnswer, hasValue, isComplete } from './logic'

interface Props {
  day: DayKey
  questions: CheckinQuestion[]
  existing: Checkin | null
  onClose: () => void
}

/** Flusso del check-in: una domanda per schermata, poi il riepilogo con la streak. */
export function CheckinFlow({ day, questions, existing, onClose }: Props) {
  const today = useToday()
  const toast = useToast()
  const doneDays = useDoneDays()
  const [answers, setAnswers] = useState<Record<ID, CheckinAnswer>>(() => existing?.answers ?? {})
  // riprendendo un check-in a metà si riparte dalla prima domanda senza risposta
  const [step, setStep] = useState(() => {
    if (!existing || existing.completedAt) return 0
    const i = questions.findIndex((qq) => !hasValue(existing.answers[qq.id]))
    return i < 0 ? 0 : i
  })
  const [saving, setSaving] = useState(false)
  const wasDone = useRef(!!existing?.completedAt)
  const advanceTimer = useRef<number | undefined>(undefined)
  useEffect(() => () => window.clearTimeout(advanceTimer.current), [])

  // Salvataggio automatico anche a metà (se chiudo, le risposte restano).
  const initial = useRef(answers)
  const pending = useRef<Record<ID, CheckinAnswer> | null>(null)
  useEffect(() => {
    if (answers === initial.current) return
    pending.current = answers
    const id = window.setTimeout(() => {
      pending.current = null
      void saveCheckin(day, answers, questions)
    }, 400)
    return () => window.clearTimeout(id)
  }, [answers, day, questions])
  useEffect(
    () => () => {
      if (pending.current) void saveCheckin(day, pending.current, questions)
    },
    [day, questions],
  )

  const total = questions.length
  const isSummary = step >= total
  const q = questions[Math.min(step, total - 1)]
  const a = q ? answers[q.id] : undefined
  const answered = hasValue(a)
  const isLast = step === total - 1

  const setAnswer = (id: ID, patch: Partial<CheckinAnswer>) =>
    setAnswers((all) => ({ ...all, [id]: { ...(all[id] ?? { value: null }), ...patch } }))

  async function persist(next: Record<ID, CheckinAnswer>) {
    try {
      return await saveCheckin(day, next, questions)
    } catch {
      toast.show('Non sono riuscito a salvare il check-in', { kind: 'error' })
      return null
    }
  }

  async function next() {
    window.clearTimeout(advanceTimer.current)
    if (q.required && !answered) return
    if (!isLast) {
      setStep((s) => s + 1)
      return
    }
    setSaving(true)
    pending.current = null
    const saved = await persist(answers)
    setSaving(false)
    if (!saved) return
    if (saved.completedAt && !wasDone.current) {
      wasDone.current = true
      fireConfetti()
    }
    setStep(total)
  }

  const back = () => {
    window.clearTimeout(advanceTimer.current)
    setStep((s) => Math.max(0, s - 1))
  }

  if (!total)
    return (
      <Card className="mx-auto max-w-xl text-center">
        <p className="text-muted">Non ci sono domande attive.</p>
        <Button className="mt-4" onClick={onClose}>
          Chiudi
        </Button>
      </Card>
    )

  if (isSummary) {
    const complete = isComplete(answers, questions)
    const done = new Set(doneDays)
    if (complete) done.add(day)
    const streak = checkinStreak(done, today)
    return (
      <Card className="mx-auto w-full max-w-xl p-6 md:p-8">
        <div className="text-center">
          <div className="text-5xl">{complete ? '🌙' : '📝'}</div>
          <h2 className="mt-3 text-2xl font-semibold">
            {complete ? 'Check-in completato' : 'Risposte salvate'}
          </h2>
          <p className="mt-1 text-sm text-muted">{relativeDayLabel(day, today)}</p>
          {complete && (
            <div className="mx-auto mt-5 inline-flex items-center gap-2 rounded-full bg-checkin/12 px-5 py-2.5 text-checkin">
              <Flame className="size-5" />
              <span className="text-lg font-bold tabular-nums">{streak}</span>
              <span className="font-medium">
                {streak === 1 ? 'giorno di fila' : 'giorni di fila'}
              </span>
            </div>
          )}
          {!complete && (
            <p className="mt-3 text-sm text-warning">
              Mancano risposte obbligatorie: il check-in non conta ancora.
            </p>
          )}
        </div>
        <ul className="mt-6 divide-y divide-border">
          {questions.map((qq) => (
            <li key={qq.id} className="py-3">
              <div className="text-sm text-muted">{qq.text}</div>
              <div className="mt-0.5 font-semibold break-words">
                {formatAnswer(qq.type, answers[qq.id])}
              </div>
              {answers[qq.id]?.extraText && (
                <div className="mt-0.5 text-sm break-words">
                  <span className="text-muted">{qq.extraTextLabel}: </span>
                  {answers[qq.id]?.extraText}
                </div>
              )}
            </li>
          ))}
        </ul>
        <div className="mt-6 flex gap-3">
          <Button variant="secondary" className="flex-1" onClick={() => setStep(0)}>
            Modifica
          </Button>
          <Button className="flex-1" onClick={onClose}>
            Fine
          </Button>
        </div>
      </Card>
    )
  }

  const autoAdvance =
    q.type !== 'text' && q.type !== 'slider10' && !q.extraTextLabel && !q.showAddictionSummary

  return (
    <Card className="mx-auto flex w-full max-w-xl flex-col p-5 md:p-8">
      <div className="flex items-center gap-3">
        <IconButton label="Indietro" size="sm" variant="ghost" onClick={back} disabled={step === 0}>
          <ArrowLeft className="size-5" />
        </IconButton>
        <div className="flex flex-1 gap-1.5" aria-label={`Domanda ${step + 1} di ${total}`}>
          {questions.map((qq, i) => (
            <span
              key={qq.id}
              className={cn(
                'h-1.5 flex-1 rounded-full transition-colors',
                i <= step ? 'bg-checkin' : 'bg-border',
              )}
            />
          ))}
        </div>
        <IconButton label="Chiudi" size="sm" variant="ghost" onClick={onClose}>
          <X className="size-5" />
        </IconButton>
      </div>

      <div className="mt-6 text-sm text-muted">
        {relativeDayLabel(day, today)} · {step + 1} di {total}
        {!q.required && ' · facoltativa'}
      </div>
      <h2 className="mt-1 text-2xl leading-tight font-semibold tracking-tight md:text-3xl">
        {q.text}
      </h2>

      <div className="mt-6" key={q.id}>
        <AnswerInput
          type={q.type}
          value={a?.value ?? null}
          onChange={(v) => setAnswer(q.id, { value: v })}
          onPick={
            autoAdvance && !isLast
              ? () => {
                  window.clearTimeout(advanceTimer.current)
                  advanceTimer.current = window.setTimeout(() => setStep((s) => s + 1), 280)
                }
              : undefined
          }
        />
      </div>

      {q.showAddictionSummary && (
        <div className="mt-4">
          <AddictionSummary day={day} />
        </div>
      )}

      {q.extraTextLabel && (
        <TextField
          className="mt-4"
          label={`${q.extraTextLabel} (facoltativo)`}
          maxLength={160}
          value={a?.extraText ?? ''}
          onChange={(e) => setAnswer(q.id, { extraText: e.target.value })}
        />
      )}

      <div className="mt-8 flex gap-3">
        {!q.required && !answered && !isLast ? (
          <Button variant="secondary" className="flex-1" onClick={next}>
            Salta
          </Button>
        ) : (
          <Button
            className="flex-1"
            size="lg"
            onClick={next}
            disabled={(q.required && !answered) || saving}
          >
            {isLast ? 'Concludi' : 'Avanti'}
          </Button>
        )}
      </div>
    </Card>
  )
}
