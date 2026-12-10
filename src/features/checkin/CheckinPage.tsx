import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Check, Clock, Flame, Pencil, Trophy } from 'lucide-react'
import { Button, Card, CardHeader, EmptyState, Sheet } from '@/components/ui'
import { PageHeader } from '@/app/PageHeader'
import type { Checkin, DayKey } from '@/db/types'
import { cn } from '@/lib/cn'
import {
  addDaysKey,
  formatDayLong,
  formatTime,
  relativeDayLabel,
  WEEKDAY_LETTER,
  weekdayOf,
} from '@/lib/dates'
import { useNow } from '@/lib/useNow'
import { useToday } from '@/lib/useToday'
import { useSetting } from '@/db/settings'
import { useCheckin, useCheckinQuestions, useCheckins, useDoneDays } from './api'
import { CheckinFlow } from './CheckinFlow'
import {
  bestCheckinStreak,
  canCheckin,
  checkinStreak,
  formatAnswer,
  isDone,
  LATE_DEADLINE,
  lateDayPending,
  SCALE5_EMOJI,
} from './logic'

export default function CheckinPage() {
  const today = useToday()
  const now = useNow(30_000)
  const [params, setParams] = useSearchParams()
  const questions = useCheckinQuestions()

  const requested = params.get('day')
  const flowDay = requested && canCheckin(requested, today, new Date(now)) ? requested : null
  const existing = useCheckin(flowDay)

  const start = (day: DayKey) => setParams({ day })
  const close = () => setParams({}, { replace: false })

  if (flowDay) {
    if (existing === undefined || !questions.length) return null
    return (
      <div className="flex min-h-[70dvh] items-start pt-2 md:items-center md:pt-0">
        <CheckinFlow
          key={flowDay}
          day={flowDay}
          questions={questions}
          existing={existing}
          onClose={close}
        />
      </div>
    )
  }

  return <Overview today={today} now={now} onStart={start} />
}

function Overview({
  today,
  now,
  onStart,
}: {
  today: DayKey
  now: number
  onStart: (d: DayKey) => void
}) {
  const { time } = useSetting('checkin')
  const questions = useCheckinQuestions()
  const doneDays = useDoneDays()
  const todayCheckin = useCheckin(today)
  const recent = useCheckins(addDaysKey(today, -29), today)
  const [viewing, setViewing] = useState<Checkin | null>(null)

  const streak = checkinStreak(doneDays, today)
  const best = bestCheckinStreak(doneDays)
  const lateDay = lateDayPending(today, doneDays, new Date(now))
  const todayDone = isDone(todayCheckin ?? undefined)
  const started = !!todayCheckin && !todayDone

  const week = useMemo(() => Array.from({ length: 7 }, (_, i) => addDaysKey(today, i - 6)), [today])
  const byDay = useMemo(() => new Map(recent.map((c) => [c.day, c])), [recent])
  const list = [...recent].filter(isDone).reverse()
  const giornata = questions.find((q) => q.builtinKey === 'giornata')

  return (
    <>
      <PageHeader title="Check-in" subtitle="Cinque domande veloci per chiudere la giornata" />

      {lateDay && (
        <Card className="mb-4 md:mb-6" padded={false}>
          <div className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center">
            <div className="flex min-w-0 flex-1 items-center gap-4">
              <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-warning/15 text-warning">
                <Clock className="size-5" />
              </span>
              <div className="min-w-0 flex-1">
                <div className="font-semibold">Il check-in di ieri non è stato fatto</div>
                <div className="text-sm text-muted">
                  Puoi ancora farlo fino alle {LATE_DEADLINE} di oggi.
                </div>
              </div>
            </div>
            <Button variant="secondary" onClick={() => onStart(lateDay)}>
              Fai quello di ieri
            </Button>
          </div>
        </Card>
      )}

      <div className="grid gap-4 md:grid-cols-[1.3fr_1fr] md:gap-6">
        <Card variant="strong" className="p-6 md:p-8">
          <div className="flex items-start gap-4">
            <div className="min-w-0 flex-1">
              <div className="text-sm opacity-60">{formatDayLong(today)}</div>
              <h2 className="mt-1 text-3xl leading-tight font-semibold tracking-tight">
                {todayDone ? 'Check-in fatto' : started ? 'Check-in a metà' : 'Check-in di oggi'}
              </h2>
              <p className="mt-2 text-sm opacity-70">
                {todayDone
                  ? `Completato alle ${formatTime(todayCheckin!.completedAt!)}. Puoi rivederlo o modificarlo.`
                  : `Promemoria alle ${time}. Le prime tre domande sono obbligatorie.`}
              </p>
            </div>
            <span
              className={cn(
                'flex size-14 shrink-0 items-center justify-center rounded-full text-2xl',
                todayDone ? 'bg-success text-white' : 'bg-white/10',
              )}
            >
              {todayDone ? <Check className="size-7" /> : '🌙'}
            </span>
          </div>
          <div className="mt-6 flex flex-wrap gap-3">
            {todayDone ? (
              <>
                <Button
                  variant="light"
                  icon={<Pencil className="size-4" />}
                  onClick={() => onStart(today)}
                >
                  Modifica
                </Button>
                <Button
                  variant="strong"
                  className="bg-white/10"
                  onClick={() => todayCheckin && setViewing(todayCheckin)}
                >
                  Rivedi le risposte
                </Button>
              </>
            ) : (
              <Button size="lg" onClick={() => onStart(today)}>
                {started ? 'Riprendi il check-in' : 'Inizia il check-in'}
              </Button>
            )}
          </div>
        </Card>

        <Card>
          <CardHeader title="Serie" subtitle="Giorni di fila con il check-in fatto" />
          <div className="flex items-end gap-6">
            <div>
              <div className="flex items-center gap-2 text-5xl font-bold tracking-tight text-checkin tabular-nums">
                <Flame className="size-9" />
                {streak}
              </div>
              <div className="mt-1 text-sm text-muted">{streak === 1 ? 'giorno' : 'giorni'}</div>
            </div>
            <div className="ml-auto text-right">
              <div className="flex items-center justify-end gap-1.5 text-sm text-muted">
                <Trophy className="size-4" /> Record
              </div>
              <div className="text-2xl font-bold tabular-nums">{best}</div>
            </div>
          </div>
          <div className="mt-6 grid grid-cols-7 gap-1.5">
            {week.map((d) => {
              const c = byDay.get(d)
              const done = isDone(c)
              return (
                <button
                  key={d}
                  type="button"
                  disabled={!done}
                  onClick={() => c && setViewing(c)}
                  title={relativeDayLabel(d, today)}
                  className="flex flex-col items-center gap-1.5"
                >
                  <span className="text-xs text-muted">{WEEKDAY_LETTER[weekdayOf(d)]}</span>
                  <span
                    className={cn(
                      'flex size-9 items-center justify-center rounded-full text-sm',
                      done ? 'bg-checkin text-white' : 'bg-surface-muted text-muted',
                      d === today && !done && 'ring-2 ring-checkin/50',
                    )}
                  >
                    {done ? <Check className="size-4" /> : ''}
                  </span>
                </button>
              )
            })}
          </div>
        </Card>
      </div>

      <Card className="mt-4 md:mt-6">
        <CardHeader title="Ultimi check-in" subtitle="Ultimi 30 giorni" />
        {list.length === 0 ? (
          <EmptyState
            icon={<span className="text-3xl">🌙</span>}
            title="Ancora nessun check-in"
            description="Il primo check-in fa partire la serie."
          />
        ) : (
          <ul className="-mx-2 divide-y divide-border">
            {list.map((c) => {
              const g = giornata ? c.answers[giornata.id]?.value : null
              return (
                <li key={c.id}>
                  <button
                    type="button"
                    onClick={() => setViewing(c)}
                    className="flex w-full items-center gap-3 rounded-2xl px-2 py-3 text-left hover:bg-surface-muted"
                  >
                    <span className="text-2xl">
                      {typeof g === 'number' ? SCALE5_EMOJI[g - 1] : '🌙'}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block font-medium first-letter:uppercase">
                        {relativeDayLabel(c.day, today)}
                      </span>
                      <span className="block truncate text-sm text-muted">
                        {questions
                          .filter((q) => q.type !== 'text' && c.answers[q.id])
                          .slice(0, 3)
                          .map((q) => formatAnswer(q.type, c.answers[q.id]))
                          .join(' · ')}
                      </span>
                    </span>
                  </button>
                </li>
              )
            })}
          </ul>
        )}
      </Card>

      <AnswersSheet
        checkin={viewing}
        today={today}
        now={now}
        onClose={() => setViewing(null)}
        onEdit={(d) => {
          setViewing(null)
          onStart(d)
        }}
      />
    </>
  )
}

function AnswersSheet({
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
