import { useState } from 'react'
import { Bell, Plus, RotateCcw, Trash2 } from 'lucide-react'
import {
  Badge,
  Button,
  Card,
  CardHeader,
  Menu,
  Sheet,
  Switch,
  TextField,
  TimeInput,
  useToast,
} from '@/components/ui'
import { setSetting, useSetting } from '@/db/settings'
import type { CheckinAnswerType, CheckinQuestion } from '@/db/types'
import { ANSWER_TYPE_LABELS } from '@/features/checkin/logic'
import { cn } from '@/lib/cn'
import { SortableList } from '../SortableList'
import { NotificationSettings } from './NotificationSettings'
import {
  deleteQuestion,
  isNumericType,
  keepsOneRequired,
  reorderQuestions,
  restoreDefaultQuestions,
  saveQuestion,
  setQuestionActive,
  useAllCheckinQuestions,
  useAnswerCounts,
} from './api'

const ONE_REQUIRED =
  'Serve almeno una domanda attiva obbligatoria per contare il check-in come fatto.'

export function CheckinTab() {
  const checkin = useSetting('checkin')
  const questions = useAllCheckinQuestions()
  const counts = useAnswerCounts()
  const toast = useToast()
  const [editing, setEditing] = useState<CheckinQuestion | 'new' | null>(null)

  const toggleActive = (q: CheckinQuestion) => {
    if (q.active && !keepsOneRequired(questions, q.id, { active: false }))
      return toast.show(ONE_REQUIRED, { kind: 'warning' })
    void setQuestionActive(q, !q.active)
  }

  return (
    <div className="grid grid-cols-1 gap-4 md:gap-5 lg:grid-cols-[minmax(0,22rem)_minmax(0,1fr)] lg:items-start">
      <Card>
        <CardHeader
          icon={
            <span className="flex size-10 items-center justify-center rounded-full bg-checkin/15 text-checkin">
              <Bell className="size-5" />
            </span>
          }
          title="Orario del check-in"
        />
        <TimeInput
          label="Promemoria alle"
          value={checkin.time}
          allowEmpty={false}
          // con un orario nuovo la notifica di oggi può ripartire
          onChange={(v) => v && setSetting('checkin', { time: v, lastNotifiedDay: null })}
          hint="Dopo quest'ora, se il check-in non è fatto, UrLife te lo ricorda appena la apri."
        />
        <NotificationSettings enabled={checkin.notificationsEnabled} time={checkin.time} />
      </Card>

      <Card>
        <CardHeader
          title="Domande"
          subtitle="Trascina per cambiare l'ordine. Tocca una domanda per modificarla."
          action={
            <div className="flex items-center gap-1">
              <Button
                size="sm"
                variant="secondary"
                icon={<Plus className="size-4" />}
                onClick={() => setEditing('new')}
              >
                Nuova
              </Button>
              <Menu
                label="Altre azioni: domande"
                items={[
                  {
                    label: 'Ripristina le domande predefinite',
                    icon: <RotateCcw className="size-4" />,
                    onSelect: async () => {
                      const added = await restoreDefaultQuestions()
                      toast.show(
                        added
                          ? `Domande predefinite ripristinate (${added} ricreate)`
                          : 'Domande predefinite riattivate',
                        { kind: 'success' },
                      )
                    },
                  },
                ]}
              />
            </div>
          }
        />
        <SortableList
          items={questions}
          onReorder={(ids) => void reorderQuestions(ids)}
          itemLabel={(q) => q.text}
          renderItem={(q) => (
            <>
              <button
                type="button"
                onClick={() => setEditing(q)}
                className={cn('min-w-0 flex-1 py-2.5 text-left', !q.active && 'opacity-50')}
              >
                <span className="block text-sm font-semibold">{q.text}</span>
                <span className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-muted">
                  {ANSWER_TYPE_LABELS[q.type]}
                  {q.required && <Badge token="accent">Obbligatoria</Badge>}
                  {q.inChart && isNumericType(q.type) && <Badge>Nel grafico</Badge>}
                  {!q.active && <Badge>Disattivata</Badge>}
                </span>
              </button>
              <Switch
                className="shrink-0"
                label={<span className="sr-only">Attiva: {q.text}</span>}
                checked={q.active}
                onChange={() => toggleActive(q)}
              />
            </>
          )}
        />
        <p className="mt-3 text-xs text-muted">
          Le domande disattivate non compaiono nel check-in né nei grafici; le risposte già date
          restano salvate.
        </p>
      </Card>

      <Sheet
        open={editing != null}
        onClose={() => setEditing(null)}
        title={editing === 'new' ? 'Nuova domanda' : 'Modifica domanda'}
      >
        {editing != null && (
          <QuestionForm
            key={editing === 'new' ? 'new' : editing.id}
            question={editing === 'new' ? undefined : editing}
            all={questions}
            answers={editing === 'new' ? 0 : (counts[editing.id] ?? 0)}
            onDone={() => setEditing(null)}
          />
        )}
      </Sheet>
    </div>
  )
}

const TYPES: CheckinAnswerType[] = ['scale5', 'slider10', 'yesPartialNo', 'yesno', 'text']

function QuestionForm({
  question,
  all,
  answers,
  onDone,
}: {
  question?: CheckinQuestion
  all: CheckinQuestion[]
  answers: number
  onDone: () => void
}) {
  const toast = useToast()
  const [text, setText] = useState(question?.text ?? '')
  const [type, setType] = useState<CheckinAnswerType>(question?.type ?? 'scale5')
  const [required, setRequired] = useState(question?.required ?? false)
  const [extraOn, setExtraOn] = useState(!!question?.extraTextLabel)
  const [extraLabel, setExtraLabel] = useState(question?.extraTextLabel ?? '')
  const [summary, setSummary] = useState(question?.showAddictionSummary ?? false)
  const [inChart, setInChart] = useState(question?.inChart ?? true)
  const [error, setError] = useState<string | null>(null)
  const typeLocked = answers > 0
  const numeric = isNumericType(type)

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!text.trim()) return setError('Scrivi la domanda')
    if (question && !keepsOneRequired(all, question.id, { required })) return setError(ONE_REQUIRED)
    await saveQuestion(
      {
        text,
        type,
        required,
        extraTextLabel: extraOn && numeric ? extraLabel || 'Note' : null,
        showAddictionSummary: summary,
        inChart,
      },
      question,
    )
    onDone()
  }

  const remove = async () => {
    if (!question) return
    if (!keepsOneRequired(all, question.id, 'delete')) return setError(ONE_REQUIRED)
    const undo = await deleteQuestion(question)
    onDone()
    toast.show('Domanda eliminata', { action: { label: 'Annulla', onClick: () => void undo() } })
  }

  return (
    <form onSubmit={submit} className="grid gap-4">
      <TextField
        label="Domanda"
        value={text}
        autoFocus
        maxLength={120}
        placeholder="Es. Quanto ti sei mosso oggi?"
        onChange={(e) => {
          setText(e.target.value)
          setError(null)
        }}
      />
      <fieldset>
        <legend className="mb-1.5 text-sm font-medium text-muted">Tipo di risposta</legend>
        <div className="flex flex-wrap gap-2">
          {TYPES.map((t) => (
            <button
              key={t}
              type="button"
              aria-pressed={t === type}
              disabled={typeLocked && t !== type}
              onClick={() => setType(t)}
              className="min-h-10 rounded-full bg-surface-muted px-3.5 text-sm font-medium transition active:scale-95 disabled:opacity-40 aria-pressed:bg-accent aria-pressed:text-on-accent"
            >
              {ANSWER_TYPE_LABELS[t]}
            </button>
          ))}
        </div>
        {typeLocked && (
          <p className="mt-1.5 text-xs text-muted">
            Ha già {answers} {answers === 1 ? 'risposta' : 'risposte'}: per cambiare tipo crea una
            nuova domanda (e disattiva questa).
          </p>
        )}
      </fieldset>

      <div className="grid gap-1 rounded-2xl bg-surface-muted px-4 py-1">
        <Switch
          label="Obbligatoria per contare il check-in come fatto"
          checked={required}
          onChange={setRequired}
        />
        {numeric && (
          <Switch
            label="Mostra nel grafico dell'andamento"
            checked={inChart}
            onChange={setInChart}
          />
        )}
        {numeric && (
          <Switch
            label="Campo di testo facoltativo sotto la risposta"
            checked={extraOn}
            onChange={setExtraOn}
          />
        )}
        <Switch
          label="Mostra il riepilogo delle dipendenze di oggi"
          checked={summary}
          onChange={setSummary}
        />
      </div>
      {numeric && extraOn && (
        <TextField
          label="Etichetta del campo di testo"
          value={extraLabel}
          maxLength={60}
          placeholder="Es. Cosa ha scatenato la voglia?"
          onChange={(e) => setExtraLabel(e.target.value)}
        />
      )}

      {error && <p className="text-sm text-danger">{error}</p>}
      <div className="flex gap-3">
        {question && (
          <Button
            variant="secondary"
            icon={<Trash2 className="size-4 text-danger" />}
            onClick={remove}
          >
            Elimina
          </Button>
        )}
        <Button type="submit" className="flex-1" size="lg">
          {question ? 'Salva' : 'Aggiungi domanda'}
        </Button>
      </div>
    </form>
  )
}
