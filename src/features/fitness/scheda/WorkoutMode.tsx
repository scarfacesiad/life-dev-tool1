import { useEffect, useMemo, useRef, useState } from 'react'
import {
  ArrowLeft,
  CalendarCheck2,
  CalendarPlus,
  Check,
  Minus,
  NotebookPen,
  Plus,
  Timer,
  Trash2,
  Trophy,
} from 'lucide-react'
import {
  Button,
  Card,
  ConfirmDialog,
  IconButton,
  Menu,
  ProgressBar,
  TextArea,
  useToast,
} from '@/components/ui'
import { db } from '@/db/db'
import { useLive } from '@/db/hooks'
import type { Exercise, ID, SessionSet, WorkoutSession } from '@/db/types'
import { cn } from '@/lib/cn'
import { fireConfetti } from '@/lib/confetti'
import { formatDayLong } from '@/lib/dates'
import { formatNumber, parseDecimal } from '@/lib/numbers'
import { useNow } from '@/lib/useNow'
import {
  addSessionToCalendar,
  deleteSession,
  finishSession,
  updateSession,
  useSession,
  useSessionEvent,
  useSessions,
} from './api'
import { cancelRestAlarm, primeAudio, scheduleRestAlarm } from './restAlarm'
import {
  formatClock,
  formatDuration,
  formatKg,
  formatReps,
  formatRest,
  groupSets,
  lastNote,
  lastPerformance,
  newRecords,
  restRemaining,
  sessionSummary,
} from './stats'

/** "3 × 8–10 · recupero 1:30 min" dai valori copiati nella sessione (o dalla scheda). */
function targetLine(n: number, s: SessionSet, ex: Exercise | undefined) {
  const min = s.repsMin ?? ex?.repsMin
  const max = s.repsMax ?? ex?.repsMax ?? min
  const rest = s.restSec ?? ex?.restSec
  return [
    min != null ? `${n} × ${formatReps(min, max ?? min)}` : `${n} serie`,
    rest != null ? `recupero ${formatRest(rest)}` : null,
  ]
    .filter(Boolean)
    .join(' · ')
}

/** Modalità allenamento a schermo intero (anche per rivedere/modificare una sessione finita). */
export function WorkoutMode({ sessionId, onClose }: { sessionId: ID; onClose: () => void }) {
  const session = useSession(sessionId)
  const sessions = useSessions()
  const closed = useRef(false)
  useEffect(() => {
    if (session === null && !closed.current) {
      closed.current = true
      onClose()
    }
  }, [session, onClose])
  if (!session) return null
  return <WorkoutEditor key={session.id} session={session} sessions={sessions} onClose={onClose} />
}

/** ISO tra `sec` secondi (fuori dal componente: Date.now non è "puro"). */
const isoIn = (sec: number, from = Date.now()) => new Date(from + sec * 1000).toISOString()
const msNow = () => Date.now()

interface Rest {
  endsAt: string
  total: number
}

function WorkoutEditor({
  session,
  sessions,
  onClose,
}: {
  session: WorkoutSession
  sessions: WorkoutSession[]
  onClose: () => void
}) {
  const toast = useToast()
  const [sets, setSets] = useState<SessionSet[]>(session.sets)
  const [notes, setNotes] = useState<Record<ID, string>>(session.notes ?? {})
  /** Esercizi con il campo nota aperto (quelli che hanno già una nota lo sono sempre). */
  const [notesOpen, setNotesOpen] = useState<Set<ID>>(new Set())
  const [rest, setRest] = useState<Rest | null>(
    session.restEndsAt ? { endsAt: session.restEndsAt, total: session.restTotalSec ?? 90 } : null,
  )
  const [summary, setSummary] = useState<WorkoutSession | null>(null)
  const [confirm, setConfirm] = useState<'finish' | 'discard' | 'empty' | null>(null)
  const finished = session.endedAt != null && !summary
  const now = useNow(250, !summary)

  // Salvataggio automatico di serie e note (debounce) + alla chiusura.
  const initial = useRef({ sets, notes })
  const pending = useRef<Pick<WorkoutSession, 'sets' | 'notes'> | null>(null)
  useEffect(() => {
    if (sets === initial.current.sets && notes === initial.current.notes) return
    pending.current = { sets, notes }
    const id = window.setTimeout(() => {
      pending.current = null
      void updateSession(session.id, { sets, notes })
    }, 400)
    return () => window.clearTimeout(id)
  }, [sets, notes, session.id])
  useEffect(
    () => () => {
      if (pending.current) void updateSession(session.id, pending.current)
    },
    [session.id],
  )

  // Riaprendo un allenamento con un recupero in corso, riprogramma l'avviso.
  useEffect(() => {
    if (session.restEndsAt && !session.endedAt)
      scheduleRestAlarm(new Date(session.restEndsAt).getTime())
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const exerciseIds = useMemo(() => [...new Set(sets.map((s) => s.exerciseId))], [sets])
  const exercises = useLive(
    async () =>
      new Map((await db.exercises.bulkGet(exerciseIds)).filter(Boolean).map((e) => [e!.id, e!])),
    [exerciseIds.join(',')],
    new Map<ID, Exercise>(),
  )
  const before = useMemo(
    () => sessions.filter((s) => s.id !== session.id && s.startedAt < session.startedAt),
    [sessions, session.id, session.startedAt],
  )

  const groups = groupSets(sets)
  const doneCount = sets.filter((s) => s.done).length
  const elapsedMin =
    ((session.endedAt ? Date.parse(session.endedAt) : now) - Date.parse(session.startedAt)) / 60000
  const remaining = rest ? restRemaining(rest.endsAt, now) : 0

  const setRestState = (r: Rest | null) => {
    setRest(r)
    if (r) scheduleRestAlarm(Date.parse(r.endsAt))
    else cancelRestAlarm()
    void updateSession(session.id, {
      restEndsAt: r?.endsAt ?? null,
      restTotalSec: r?.total ?? null,
    })
  }

  const patchSet = (i: number, patch: Partial<SessionSet>) =>
    setSets((all) => all.map((s, k) => (k === i ? { ...s, ...patch } : s)))

  const toggleSet = (i: number) => {
    const s = sets[i]
    const done = !s.done
    primeAudio()
    patchSet(i, { done, doneAt: done ? new Date().toISOString() : null })
    if (!done || finished) return
    navigator.vibrate?.(15)
    const left = sets.filter((x, k) => k !== i && !x.done).length
    const sec = s.restSec ?? exercises.get(s.exerciseId)?.restSec ?? 90
    if (left > 0 && sec > 0) setRestState({ endsAt: isoIn(sec), total: sec })
    else if (rest) setRestState(null)
  }

  const adjustRest = (delta: number) => {
    if (!rest) return
    const t = msNow()
    const end = Math.max(t, Date.parse(rest.endsAt)) + delta * 1000
    if (end <= t) return setRestState(null)
    setRestState({ endsAt: isoIn(0, end), total: Math.max(rest.total + delta, 1) })
  }

  const addSet = (exerciseId: string) =>
    setSets((all) => {
      const idx = all.map((s) => s.exerciseId).lastIndexOf(exerciseId)
      const last = all[idx]
      const copy: SessionSet = { ...last, setIndex: last.setIndex + 1, done: false, doneAt: null }
      return [...all.slice(0, idx + 1), copy, ...all.slice(idx + 1)]
    })

  const removeSet = (i: number) => setSets((all) => all.filter((_, k) => k !== i))

  const finish = async () => {
    setConfirm(null)
    const s = await finishSession(session.id, sets, notes)
    pending.current = null
    cancelRestAlarm()
    setRest(null)
    if (s) {
      setSummary(s)
      fireConfetti()
    }
  }

  const discard = async () => {
    setConfirm(null)
    pending.current = null
    cancelRestAlarm()
    const undo = await deleteSession({ ...session, sets, notes })
    onClose()
    toast.show(finished ? 'Sessione eliminata' : 'Allenamento annullato', {
      action: { label: 'Annulla', onClick: () => void undo() },
    })
  }

  const onFinishClick = () => {
    if (finished) return onClose()
    if (doneCount === 0) return setConfirm('empty')
    if (doneCount < sets.length) return setConfirm('finish')
    void finish()
  }

  if (summary) return <Summary session={summary} before={before} onClose={onClose} />

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Allenamento: ${session.name}`}
      className="fixed inset-0 z-40 animate-fade-in overflow-y-auto bg-bg"
    >
      <div className="mx-auto max-w-2xl px-4 pt-4 pb-44 md:px-6">
        <div className="mb-3 flex items-center gap-2">
          <IconButton
            label={finished ? 'Chiudi' : 'Riduci (l’allenamento resta in corso)'}
            variant="ghost"
            size="sm"
            onClick={onClose}
          >
            <ArrowLeft className="size-5" />
          </IconButton>
          <div className="min-w-0 flex-1">
            <div className="text-xs font-medium tracking-wide text-muted uppercase">
              {finished ? `Sessione del ${formatDayLong(session.day)}` : 'Allenamento in corso'}
            </div>
            <h2 className="truncate text-xl font-semibold">{session.name}</h2>
          </div>
          <div
            className="rounded-full bg-surface-muted px-3 py-1.5 text-sm font-semibold tabular-nums"
            aria-label="Durata"
          >
            {finished ? formatDuration(elapsedMin) : formatClock(elapsedMin * 60)}
          </div>
          <Menu
            items={[
              {
                label: finished ? 'Elimina sessione' : 'Annulla allenamento',
                icon: <Trash2 className="size-4" />,
                danger: true,
                onSelect: () => setConfirm('discard'),
              },
            ]}
          />
        </div>

        <div className="mb-5 flex items-center gap-3">
          <ProgressBar
            value={sets.length ? doneCount / sets.length : 0}
            color="fitness"
            label="Serie completate"
          />
          <span className="shrink-0 text-sm font-semibold tabular-nums">
            {doneCount}/{sets.length} serie
          </span>
        </div>

        {groups.length === 0 && (
          <Card className="text-center text-sm text-muted">
            Questo giorno della scheda non ha esercizi.
          </Card>
        )}

        <div className="grid gap-4">
          {groups.map((g) => {
            const ex = exercises.get(g.exerciseId)
            const first = g.sets[0]
            const last = lastPerformance(before, { id: g.exerciseId, name: g.name })
            const prevNote = lastNote(before, { id: g.exerciseId, name: g.name })
            const note = notes[g.exerciseId] ?? ''
            const noteOpen = note !== '' || notesOpen.has(g.exerciseId)
            const allDone = g.sets.every((s) => s.done)
            return (
              <Card key={g.exerciseId} className={cn(allDone && 'ring-2 ring-success/40')}>
                <div className="mb-3 flex items-start gap-3">
                  <div className="min-w-0 flex-1">
                    <h3 className="text-lg leading-tight font-semibold">{g.name}</h3>
                    <p className="mt-0.5 text-sm text-muted">
                      {targetLine(g.sets.length, first, ex)}
                    </p>
                    {ex?.notes && <p className="mt-1 text-sm italic opacity-80">{ex.notes}</p>}
                    {last && (
                      <p className="mt-1 text-xs text-muted">
                        Ultima volta:{' '}
                        {last
                          .map(
                            (s) =>
                              `${s.weightKg != null ? formatNumber(s.weightKg, 2) : '–'} × ${s.reps ?? '–'}`,
                          )
                          .join(', ')}
                      </p>
                    )}
                    {prevNote && (
                      <p className="mt-1 flex gap-1.5 text-xs text-muted">
                        <NotebookPen className="mt-px size-3.5 shrink-0" aria-hidden />
                        <span>
                          Nota dell’ultima volta: <span className="italic">{prevNote.text}</span>
                        </span>
                      </p>
                    )}
                  </div>
                  {allDone && (
                    <span className="flex size-8 items-center justify-center rounded-full bg-success text-white">
                      <Check className="size-5" />
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-[2rem_1fr_1fr_2.75rem] items-center gap-x-2 gap-y-2">
                  <span className="text-center text-xs text-muted">Serie</span>
                  <span className="text-xs text-muted">Kg</span>
                  <span className="text-xs text-muted">Ripetizioni</span>
                  <span />
                  {g.sets.map((s, k) => (
                    <SetRow
                      key={s.i}
                      n={k + 1}
                      set={s}
                      onChange={(patch) => patchSet(s.i, patch)}
                      onToggle={() => toggleSet(s.i)}
                    />
                  ))}
                </div>
                {noteOpen && (
                  <TextArea
                    label={`Nota: ${g.name}`}
                    className="mt-3 [&_label]:sr-only"
                    rows={2}
                    autoFocus={note === ''}
                    placeholder="Es. spalla un po’ rigida, la prossima volta +2,5 kg…"
                    value={note}
                    onChange={(e) => {
                      const text = e.target.value
                      setNotes((all) => ({ ...all, [g.exerciseId]: text }))
                    }}
                    onBlur={() => {
                      // nota lasciata vuota: il campo si richiude
                      if (!note.trim()) {
                        setNotesOpen((open) => {
                          const next = new Set(open)
                          next.delete(g.exerciseId)
                          return next
                        })
                        if (note !== '')
                          setNotes((all) => {
                            const next = { ...all }
                            delete next[g.exerciseId]
                            return next
                          })
                      }
                    }}
                  />
                )}
                <div className="mt-3 flex flex-wrap gap-2">
                  <Button
                    size="sm"
                    variant="secondary"
                    icon={<Plus className="size-4" />}
                    onClick={() => addSet(g.exerciseId)}
                  >
                    Serie
                  </Button>
                  {!noteOpen && (
                    <Button
                      size="sm"
                      variant="secondary"
                      icon={<Plus className="size-4" />}
                      aria-label={`Aggiungi una nota: ${g.name}`}
                      onClick={() => setNotesOpen((open) => new Set(open).add(g.exerciseId))}
                    >
                      Nota
                    </Button>
                  )}
                  {g.sets.length > 1 && !g.sets[g.sets.length - 1].done && (
                    <Button
                      size="sm"
                      variant="ghost"
                      icon={<Minus className="size-4" />}
                      onClick={() => removeSet(g.sets[g.sets.length - 1].i)}
                    >
                      Togli l'ultima
                    </Button>
                  )}
                </div>
              </Card>
            )
          })}
        </div>
      </div>

      {/* Barra in basso: timer di recupero + termina */}
      <div className="fixed inset-x-0 bottom-0 z-10 border-t border-border bg-bg/95 px-4 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))] backdrop-blur">
        <div className="mx-auto grid max-w-2xl gap-3">
          {rest && !finished && (
            <div
              className={cn(
                'flex items-center gap-3 rounded-2xl px-4 py-3',
                remaining > 0 ? 'bg-surface-strong text-on-strong' : 'bg-success text-white',
              )}
              role="timer"
              aria-live={remaining > 0 ? 'off' : 'assertive'}
            >
              <Timer className="size-5 shrink-0" />
              <div className="min-w-0 flex-1">
                <div className="text-xs opacity-75">
                  {remaining > 0 ? 'Recupero' : 'Recupero finito'}
                </div>
                <div className="text-2xl leading-none font-bold tabular-nums">
                  {remaining > 0 ? formatClock(remaining) : 'Vai! 💪'}
                </div>
                {remaining > 0 && (
                  <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/15">
                    <div
                      className="h-full rounded-full bg-accent transition-[width] duration-200"
                      style={{ width: `${Math.min(100, (remaining / rest.total) * 100)}%` }}
                    />
                  </div>
                )}
              </div>
              {remaining > 0 ? (
                <>
                  <RestButton label="Togli 15 secondi" onClick={() => adjustRest(-15)}>
                    −15
                  </RestButton>
                  <RestButton label="Aggiungi 15 secondi" onClick={() => adjustRest(15)}>
                    +15
                  </RestButton>
                  <RestButton label="Salta il recupero" onClick={() => setRestState(null)}>
                    Salta
                  </RestButton>
                </>
              ) : (
                <RestButton label="Chiudi" onClick={() => setRestState(null)}>
                  OK
                </RestButton>
              )}
            </div>
          )}
          <Button block size="lg" variant={finished ? 'strong' : 'primary'} onClick={onFinishClick}>
            {finished ? 'Fatto' : 'Termina allenamento'}
          </Button>
        </div>
      </div>

      <ConfirmDialog
        open={confirm === 'finish'}
        title="Terminare l'allenamento?"
        message={`Mancano ${sets.length - doneCount} serie: resteranno come non fatte.`}
        confirmLabel="Termina"
        onConfirm={() => void finish()}
        onCancel={() => setConfirm(null)}
      />
      <ConfirmDialog
        open={confirm === 'empty'}
        title="Nessuna serie fatta"
        message="Non hai spuntato nessuna serie: vuoi annullare questo allenamento?"
        confirmLabel="Annulla allenamento"
        cancelLabel="Continua"
        danger
        onConfirm={() => void discard()}
        onCancel={() => setConfirm(null)}
      />
      <ConfirmDialog
        open={confirm === 'discard'}
        title={finished ? 'Eliminare la sessione?' : "Annullare l'allenamento?"}
        message={
          finished
            ? 'Sparirà dallo storico e dal calendario.'
            : 'Le serie fatte finora non verranno salvate.'
        }
        confirmLabel={finished ? 'Elimina' : 'Annulla allenamento'}
        cancelLabel="Indietro"
        danger
        onConfirm={() => void discard()}
        onCancel={() => setConfirm(null)}
      />
    </div>
  )
}

function RestButton({
  label,
  onClick,
  children,
}: {
  label: string
  onClick: () => void
  children: React.ReactNode
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      className="min-h-11 min-w-11 shrink-0 rounded-full bg-white/15 px-3 text-sm font-semibold transition active:scale-95"
    >
      {children}
    </button>
  )
}

function SetRow({
  n,
  set,
  onChange,
  onToggle,
}: {
  n: number
  set: SessionSet
  onChange: (patch: Partial<SessionSet>) => void
  onToggle: () => void
}) {
  return (
    <>
      <span
        className={cn(
          'flex size-8 items-center justify-center justify-self-center rounded-full text-sm font-semibold',
          set.done ? 'bg-success/15 text-success' : 'bg-surface-muted',
        )}
      >
        {n}
      </span>
      <NumCell
        label={`Serie ${n}: kg`}
        value={set.weightKg}
        decimal
        done={set.done}
        onChange={(v) => onChange({ weightKg: v })}
      />
      <NumCell
        label={`Serie ${n}: ripetizioni`}
        value={set.reps}
        done={set.done}
        onChange={(v) => onChange({ reps: v })}
      />
      <button
        type="button"
        role="checkbox"
        aria-checked={set.done}
        aria-label={`Serie ${n} fatta`}
        onClick={onToggle}
        className={cn(
          'flex size-11 items-center justify-center rounded-full transition active:scale-95',
          set.done ? 'bg-success text-white' : 'bg-surface-muted text-muted hover:text-text',
        )}
      >
        <Check className="size-5" />
      </button>
    </>
  )
}

const fmt = (v: number | null, decimal?: boolean) =>
  v == null ? '' : decimal ? formatNumber(v, 2) : String(v)

/** Campo numerico compatto (virgola decimale per i kg). */
function NumCell({
  label,
  value,
  decimal,
  done,
  onChange,
}: {
  label: string
  value: number | null
  decimal?: boolean
  done: boolean
  onChange: (v: number | null) => void
}) {
  const [text, setText] = useState(fmt(value, decimal))
  const [prev, setPrev] = useState(value)
  if (value !== prev) {
    setPrev(value)
    if (parseDecimal(text) !== value) setText(fmt(value, decimal))
  }
  return (
    <input
      aria-label={label}
      inputMode={decimal ? 'decimal' : 'numeric'}
      value={text}
      placeholder="—"
      onFocus={(e) => e.target.select()}
      onChange={(e) => {
        const t = e.target.value.replace(/[^\d.,]/g, '')
        setText(t)
        const n = t.trim() === '' ? null : parseDecimal(t)
        if (n === null && t.trim() !== '') return
        const v = n == null ? null : decimal ? Math.round(n * 100) / 100 : Math.round(n)
        setPrev(v)
        onChange(v)
      }}
      onBlur={() => setText(fmt(value, decimal))}
      className={cn(
        'h-11 w-full min-w-0 rounded-xl border border-border bg-surface px-3 text-center text-base font-semibold tabular-nums outline-none focus:border-accent focus:ring-2 focus:ring-accent/25',
        done && 'border-transparent bg-success/10',
      )}
    />
  )
}

function Summary({
  session,
  before,
  onClose,
}: {
  session: WorkoutSession
  before: WorkoutSession[]
  onClose: () => void
}) {
  const toast = useToast()
  const event = useSessionEvent(session)
  const sum = sessionSummary(session)
  const records = newRecords(session, before)
  const add = async () => {
    await addSessionToCalendar(session)
    toast.show('Allenamento aggiunto al calendario', { kind: 'success' })
  }
  const stat = (label: string, value: string) => (
    <div className="rounded-2xl bg-surface p-4 shadow-soft">
      <div className="text-sm text-muted">{label}</div>
      <div className="mt-1 text-2xl font-bold tracking-tight tabular-nums">{value}</div>
    </div>
  )
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Allenamento completato"
      className="fixed inset-0 z-40 animate-fade-in overflow-y-auto bg-bg"
    >
      <div className="mx-auto flex min-h-full max-w-md flex-col px-5 pt-12 pb-10">
        <div className="mx-auto mb-5 flex size-20 items-center justify-center rounded-full bg-fitness text-white shadow-glow">
          <Check className="size-10" />
        </div>
        <h2 className="text-center text-3xl font-semibold tracking-tight">
          Allenamento completato!
        </h2>
        <p className="mt-1 text-center text-muted">
          {session.name} · {formatDayLong(session.day)}
        </p>
        <div className="mt-8 grid grid-cols-2 gap-3">
          {stat('Durata', sum.minutes != null ? formatDuration(sum.minutes) : '—')}
          {stat('Serie', `${sum.setsDone}/${sum.setsTotal}`)}
          {stat('Esercizi', String(sum.exercises))}
          {stat('Volume', sum.volume ? `${formatNumber(sum.volume, 0)} kg` : '—')}
        </div>
        <SummaryNotes session={session} />
        {records.length > 0 && (
          <Card className="mt-4">
            <div className="mb-2 flex items-center gap-2 font-semibold">
              <Trophy className="size-5 text-warning" /> Nuovi record
            </div>
            <ul className="grid gap-1 text-sm">
              {records.map((r) => (
                <li key={r.name} className="flex justify-between gap-3">
                  <span>{r.name}</span>
                  <span className="font-semibold tabular-nums">
                    {formatKg(r.kg)}{' '}
                    <span className="font-normal text-muted">(prima {formatKg(r.previous)})</span>
                  </span>
                </li>
              ))}
            </ul>
          </Card>
        )}
        <div className="mt-auto grid gap-3 pt-8">
          {event ? (
            <p className="flex items-center justify-center gap-2 text-sm text-muted">
              <CalendarCheck2 className="size-4" /> Aggiunto al calendario
            </p>
          ) : (
            <Button
              variant="secondary"
              size="lg"
              icon={<CalendarPlus className="size-5" />}
              onClick={() => void add()}
            >
              Aggiungi al calendario
            </Button>
          )}
          <Button size="lg" onClick={onClose}>
            Chiudi
          </Button>
        </div>
      </div>
    </div>
  )
}

/** Note dell'allenamento nel riepilogo finale. */
function SummaryNotes({ session }: { session: WorkoutSession }) {
  const names = new Map(session.sets.map((s) => [s.exerciseId, s.exerciseName]))
  const list = Object.entries(session.notes ?? {})
    .map(([id, text]) => ({ id, name: names.get(id) ?? 'Esercizio', text: text.trim() }))
    .filter((n) => n.text)
  if (!list.length) return null
  return (
    <Card className="mt-4">
      <div className="mb-2 flex items-center gap-2 font-semibold">
        <NotebookPen className="size-5 text-fitness" /> Note
      </div>
      <ul className="grid gap-2 text-sm">
        {list.map((n) => (
          <li key={n.id}>
            <span className="font-medium">{n.name}:</span>{' '}
            <span className="whitespace-pre-line text-muted">{n.text}</span>
          </li>
        ))}
      </ul>
    </Card>
  )
}
