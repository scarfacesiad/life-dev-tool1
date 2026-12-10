import { useMemo, useState } from 'react'
import { addMonths, addYears, endOfISOWeek } from 'date-fns'
import { CalendarDays, Plus, X } from 'lucide-react'
import {
  Button,
  IconButton,
  SegmentedControl,
  Select,
  Sheet,
  TextArea,
  TextField,
  useToast,
} from '@/components/ui'
import type { DayKey, Goal, GoalArea, GoalHorizon, GoalProgressType, GoalStep } from '@/db/types'
import { addDaysKey, formatDate, parseDay, toDayKey } from '@/lib/dates'
import { formatNumber, parseDecimal } from '@/lib/numbers'
import { cn } from '@/lib/cn'
import { useToday } from '@/lib/useToday'
import { tokenVar } from '@/theme/tokens'
import { activeLinked, newStep, saveGoal } from './api'
import { AREA_META, AREAS, canBeParent, HORIZON_META, HORIZONS } from './stats'
import { isKnownSource, LINKED_SOURCES, linkFor, SOURCE_META, type LinkedSource } from './linked'

export interface GoalFormState {
  goal?: Goal
  parentId?: string
  horizon?: GoalHorizon
}

export function GoalForm({
  state,
  goals,
  onClose,
  onSaved,
}: {
  state: GoalFormState | null
  goals: Goal[]
  onClose: () => void
  onSaved?: (g: Goal) => void
}) {
  const open = state !== null
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={
        state?.goal
          ? 'Modifica obiettivo'
          : state?.parentId
            ? 'Nuovo sotto-obiettivo'
            : 'Nuovo obiettivo'
      }
    >
      {state && (
        <Body
          key={state.goal?.id ?? `new-${state.parentId ?? ''}`}
          state={state}
          goals={goals}
          onDone={(g) => {
            onClose()
            if (g) onSaved?.(g)
          }}
        />
      )}
    </Sheet>
  )
}

const numText = (n: number | null) => (n == null ? '' : formatNumber(n, 2))

function quickDates(h: GoalHorizon, today: DayKey): [string, DayKey][] {
  const d = parseDay(today)
  if (h === 'short')
    return [
      ['Domani', addDaysKey(today, 1)],
      ['Domenica', toDayKey(endOfISOWeek(d))],
      ['+7 giorni', addDaysKey(today, 7)],
    ]
  if (h === 'medium')
    return [
      ['+1 mese', toDayKey(addMonths(d, 1))],
      ['+3 mesi', toDayKey(addMonths(d, 3))],
      ['+6 mesi', toDayKey(addMonths(d, 6))],
    ]
  return [
    ['+1 anno', toDayKey(addYears(d, 1))],
    ['+3 anni', toDayKey(addYears(d, 3))],
    ['+5 anni', toDayKey(addYears(d, 5))],
  ]
}

function Body({
  state,
  goals,
  onDone,
}: {
  state: GoalFormState
  goals: Goal[]
  onDone: (g?: Goal) => void
}) {
  const { goal } = state
  const today = useToday()
  const toast = useToast()
  const parentPreset = state.parentId ? goals.find((g) => g.id === state.parentId) : undefined

  const [title, setTitle] = useState(goal?.title ?? '')
  const [why, setWhy] = useState(goal?.why ?? '')
  const [horizon, setHorizon] = useState<GoalHorizon>(goal?.horizon ?? state.horizon ?? 'short')
  const [dueDate, setDueDate] = useState<DayKey | null>(goal?.dueDate ?? null)
  const [area, setArea] = useState<GoalArea>(goal?.area ?? parentPreset?.area ?? 'personale')
  const [type, setType] = useState<GoalProgressType>(goal?.progressType ?? 'checklist')
  const initialSource = goal?.link && isKnownSource(goal.link.source) ? goal.link.source : null
  const [source, setSource] = useState<LinkedSource>(initialSource ?? 'money.income.month')
  const [sleepDays, setSleepDays] = useState(
    goal?.link?.source === 'sleep.avgHours' ? goal.link.days : 7,
  )
  const [steps, setSteps] = useState<GoalStep[]>(goal?.steps ?? [])
  const [newStepText, setNewStepText] = useState('')
  const [start, setStart] = useState(numText(goal?.startValue ?? null))
  const [current, setCurrent] = useState(numText(goal?.currentValue ?? null))
  const [target, setTarget] = useState(numText(goal?.targetValue ?? null))
  const [unit, setUnit] = useState(goal?.unit ?? '')
  const [parentId, setParentId] = useState<string | null>(goal?.parentId ?? state.parentId ?? null)
  const [error, setError] = useState<string | null>(null)

  const parentOptions = useMemo(
    () =>
      goals.filter(
        (g) =>
          g.id !== goal?.id &&
          (g.status === 'active' || g.id === parentId) &&
          canBeParent(g.horizon, horizon),
      ),
    [goals, goal?.id, horizon, parentId],
  )
  const validParent = parentId && parentOptions.some((p) => p.id === parentId) ? parentId : null
  const kids = goal ? goals.filter((g) => g.parentId === goal.id) : []

  const addStep = () => {
    const t = newStepText.trim()
    if (!t) return
    setSteps((s) => [...s, newStep(t)])
    setNewStepText('')
  }

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!title.trim()) return setError('Scrivi un titolo.')
    const badKid = kids.find((k) => !canBeParent(horizon, k.horizon))
    if (badKid)
      return setError(
        `"${badKid.title}" è un sotto-obiettivo a ${HORIZON_META[badKid.horizon].short.toLowerCase()} termine: l'orizzonte di questo obiettivo deve essere più lungo.`,
      )
    let numeric = { startValue: null, currentValue: null, targetValue: null } as Pick<
      Goal,
      'startValue' | 'currentValue' | 'targetValue'
    >
    if (type === 'numeric') {
      const t = parseDecimal(target)
      if (t == null) return setError('Inserisci il valore target.')
      const s = parseDecimal(start) ?? 0
      const c = parseDecimal(current) ?? s
      numeric = { startValue: s, currentValue: c, targetValue: t }
    }
    if (type === 'linked') {
      const t = parseDecimal(target)
      if (t == null || t <= 0) return setError('Inserisci il valore target.')
      const dup = SOURCE_META[source].monthly ? activeLinked(goals, source) : undefined
      if (dup && dup.id !== goal?.id)
        return setError(
          `Esiste già un obiettivo attivo "${SOURCE_META[source].label}" ("${dup.title}"): modifica quello.`,
        )
      numeric = { startValue: null, currentValue: null, targetValue: t }
    }
    const pending = newStepText.trim() ? [...steps, newStep(newStepText.trim())] : steps
    const saved = await saveGoal(
      {
        title,
        why,
        horizon,
        dueDate,
        area,
        progressType: type,
        steps: pending,
        ...numeric,
        unit: type === 'numeric' ? unit : type === 'linked' ? SOURCE_META[source].unit : '',
        parentId: validParent,
        link: type === 'linked' ? linkFor(source, sleepDays) : null,
      },
      goal,
    )
    toast.show(goal ? 'Obiettivo aggiornato' : 'Obiettivo creato', { kind: 'success' })
    onDone(saved)
  }

  const chip = (active: boolean) =>
    cn(
      'min-h-10 rounded-full px-4 text-sm font-medium transition',
      active ? 'bg-surface text-text shadow-soft' : 'text-muted hover:text-text',
    )

  return (
    <form onSubmit={submit} className="grid gap-5">
      <TextField
        label="Titolo"
        autoFocus
        value={title}
        placeholder="Es. Correre una mezza maratona"
        onChange={(e) => {
          setTitle(e.target.value)
          setError(null)
        }}
      />
      <TextArea
        label="Perché è importante (facoltativo)"
        rows={2}
        value={why}
        onChange={(e) => setWhy(e.target.value)}
      />

      <div className="grid gap-1.5">
        <span className="text-sm font-medium text-muted">Orizzonte</span>
        <SegmentedControl<GoalHorizon>
          ariaLabel="Orizzonte"
          className="w-full"
          value={horizon}
          onChange={(h) => {
            setHorizon(h)
            setError(null)
          }}
          options={HORIZONS.map((h) => ({ value: h, label: HORIZON_META[h].short }))}
        />
        <p className="text-xs text-muted">
          {HORIZON_META[horizon].span} · priorità {HORIZON_META[horizon].priority.toLowerCase()}
        </p>
      </div>

      <div className="grid gap-1.5">
        <span className="text-sm font-medium text-muted">Scadenza</span>
        <div className="flex flex-wrap items-center gap-1 rounded-3xl bg-surface-muted p-1">
          <button type="button" className={chip(dueDate === null)} onClick={() => setDueDate(null)}>
            Nessuna
          </button>
          {quickDates(horizon, today).map(([label, day]) => (
            <button
              key={label}
              type="button"
              className={chip(dueDate === day)}
              onClick={() => setDueDate(day)}
            >
              {label}
            </button>
          ))}
          <label
            className={cn(
              'relative flex cursor-pointer items-center gap-1.5',
              chip(dueDate !== null && !quickDates(horizon, today).some(([, d]) => d === dueDate)),
            )}
          >
            <CalendarDays className="size-4" aria-hidden />
            <span className="leading-10">{dueDate ? formatDate(dueDate) : 'Scegli data'}</span>
            <input
              type="date"
              aria-label="Data di scadenza"
              value={dueDate ?? ''}
              onChange={(e) => setDueDate(e.target.value || null)}
              className="absolute inset-0 cursor-pointer opacity-0"
            />
          </label>
        </div>
      </div>

      <fieldset>
        <legend className="mb-1.5 text-sm font-medium text-muted">Area</legend>
        <div className="flex flex-wrap gap-2">
          {AREAS.map((a) => {
            const active = area === a
            const c = tokenVar(AREA_META[a].token)
            return (
              <button
                key={a}
                type="button"
                aria-pressed={active}
                onClick={() => setArea(a)}
                className="min-h-10 rounded-full border px-4 text-sm font-medium transition"
                style={
                  active
                    ? { background: c, borderColor: c, color: 'white' }
                    : { borderColor: 'var(--ul-border)', color: 'var(--ul-text)' }
                }
              >
                {AREA_META[a].label}
              </button>
            )
          })}
        </div>
      </fieldset>

      <div className="grid gap-1.5">
        <span className="text-sm font-medium text-muted">Come misuro il progresso</span>
        <SegmentedControl<GoalProgressType>
          ariaLabel="Tipo di progresso"
          className="w-full"
          value={type}
          onChange={(t) => {
            setType(t)
            setError(null)
          }}
          options={[
            { value: 'checklist', label: 'Checklist' },
            { value: 'numeric', label: 'Numerico' },
            { value: 'linked', label: 'Collegato' },
          ]}
        />
      </div>

      {type === 'linked' ? (
        <div className="grid gap-3">
          <fieldset>
            <legend className="mb-1.5 text-sm font-medium text-muted">Dati letti da</legend>
            <div className="flex flex-wrap gap-2">
              {LINKED_SOURCES.map((src) => (
                <button
                  key={src}
                  type="button"
                  aria-pressed={source === src}
                  onClick={() => {
                    setSource(src)
                    setError(null)
                    setArea(SOURCE_META[src].area)
                    const auto = LINKED_SOURCES.map((x) => SOURCE_META[x].defaultTitle)
                    if (!title.trim() || auto.includes(title.trim()))
                      setTitle(SOURCE_META[src].defaultTitle)
                  }}
                  className={cn(
                    'min-h-10 rounded-full border px-4 text-sm font-medium transition',
                    source === src
                      ? 'border-surface-strong bg-surface-strong text-on-strong'
                      : 'border-border',
                  )}
                >
                  {SOURCE_META[src].label}
                </button>
              ))}
            </div>
          </fieldset>
          {source === 'sleep.avgHours' && (
            <SegmentedControl<string>
              ariaLabel="Periodo della media"
              className="w-full sm:w-auto"
              value={String(sleepDays)}
              onChange={(v) => setSleepDays(Number(v))}
              options={[
                { value: '7', label: 'Ultimi 7 giorni' },
                { value: '30', label: 'Ultimi 30 giorni' },
              ]}
            />
          )}
          <TextField
            label={SOURCE_META[source].targetLabel}
            inputMode="decimal"
            value={target}
            placeholder={source === 'sleep.avgHours' ? '7,5' : '1.500'}
            onChange={(e) => {
              setTarget(e.target.value)
              setError(null)
            }}
          />
          <p className="text-xs text-muted">
            {SOURCE_META[source].monthly
              ? source === 'money.expense.cap.month'
                ? 'Si rinnova ogni mese. La barra diventa gialla all’80% e rossa al 100%; al superamento ricevi un avviso. Lo vedi anche in Money.'
                : 'Si rinnova ogni mese, con lo storico dei mesi raggiunti o mancati. Lo vedi anche in Money.'
              : 'Il progresso si aggiorna da solo con i dati della sezione.'}
          </p>
        </div>
      ) : type === 'checklist' ? (
        <div className="grid gap-2">
          {steps.map((s, i) => (
            <div key={s.id} className="flex items-center gap-2">
              <span className="w-6 text-right text-sm text-muted tabular-nums">{i + 1}.</span>
              <input
                aria-label={`Step ${i + 1}`}
                value={s.title}
                onChange={(e) =>
                  setSteps((all) =>
                    all.map((x) => (x.id === s.id ? { ...x, title: e.target.value } : x)),
                  )
                }
                className="min-h-11 flex-1 rounded-2xl border border-border bg-surface px-4 outline-none focus:border-accent"
              />
              <IconButton
                label="Rimuovi step"
                size="sm"
                variant="ghost"
                onClick={() => setSteps((all) => all.filter((x) => x.id !== s.id))}
              >
                <X className="size-4" />
              </IconButton>
            </div>
          ))}
          <div className="flex items-center gap-2">
            <span className="w-6" />
            <input
              aria-label="Nuovo step"
              placeholder="Aggiungi uno step…"
              value={newStepText}
              onChange={(e) => setNewStepText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault()
                  addStep()
                }
              }}
              className="min-h-11 flex-1 rounded-2xl border border-dashed border-border bg-transparent px-4 outline-none focus:border-accent"
            />
            <IconButton label="Aggiungi step" size="sm" onClick={addStep}>
              <Plus className="size-4" />
            </IconButton>
          </div>
          <p className="text-xs text-muted">
            Facoltativo: se aggiungi sotto-obiettivi, il progresso diventa la media dei
            sotto-obiettivi.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <TextField
            label="Partenza"
            inputMode="decimal"
            value={start}
            placeholder="0"
            onChange={(e) => setStart(e.target.value)}
          />
          <TextField
            label="Attuale"
            inputMode="decimal"
            value={current}
            placeholder={start || '0'}
            onChange={(e) => setCurrent(e.target.value)}
          />
          <TextField
            label="Target"
            inputMode="decimal"
            value={target}
            onChange={(e) => {
              setTarget(e.target.value)
              setError(null)
            }}
          />
          <TextField
            label="Unità"
            value={unit}
            placeholder="kg, €, km…"
            onChange={(e) => setUnit(e.target.value)}
          />
        </div>
      )}

      <Select
        label="Fa parte di"
        value={validParent ?? ''}
        onChange={(e) => setParentId(e.target.value || null)}
        hint={
          horizon === 'long'
            ? 'Gli obiettivi a lungo termine sono in cima alla gerarchia.'
            : parentId && !validParent
              ? 'Il padre scelto non ha un orizzonte più lungo: verrà scollegato.'
              : 'Collega a un obiettivo con orizzonte più lungo (lungo → medio → breve).'
        }
        disabled={horizon === 'long'}
      >
        <option value="">Nessun obiettivo padre</option>
        {parentOptions.map((p) => (
          <option key={p.id} value={p.id}>
            {HORIZON_META[p.horizon].short} · {p.title}
          </option>
        ))}
      </Select>

      {error && <p className="text-sm text-danger">{error}</p>}
      <Button type="submit" size="lg">
        {goal ? 'Salva modifiche' : 'Crea obiettivo'}
      </Button>
    </form>
  )
}
