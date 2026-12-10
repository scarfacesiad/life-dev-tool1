import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ChevronRight, Pencil, Plus } from 'lucide-react'
import {
  Badge,
  Button,
  Card,
  CardHeader,
  IconButton,
  ProgressBar,
  Sheet,
  TextField,
  useToast,
} from '@/components/ui'
import { db } from '@/db/db'
import { useLive } from '@/db/hooks'
import type { Goal, GoalPeriod, MonthKey } from '@/db/types'
import { formatMonth } from '@/lib/dates'
import { formatEuro, parseEuro } from '@/lib/money'
import { limitTone } from '@/lib/status'
import { activeLinked, saveMoneyGoal, setStatus, useGoals } from '@/features/obiettivi/api'
import { CAP_TONE_TOKEN, SOURCE_META } from '@/features/obiettivi/linked'

type MoneySource = 'money.income.month' | 'money.expense.cap.month'

const euroCents = (euros: number) => Math.round(euros * 100)

/** Periodi chiusi di un mese per gli obiettivi indicati. */
function usePeriods(month: MonthKey, isCurrent: boolean) {
  return useLive(
    () => (isCurrent ? [] : db.goalPeriods.filter((p) => p.period === month).toArray()),
    [month, isCurrent],
    [] as GoalPeriod[],
  )
}

/**
 * Obiettivi Money del mese mostrato (entrate e tetto uscite). Sono gli stessi record
 * della sezione Obiettivi: modificarli qui li cambia anche là.
 */
export function MoneyGoalsCard({
  month,
  isCurrent,
  income,
  expense,
}: {
  month: MonthKey
  isCurrent: boolean
  /** Centesimi del mese mostrato. */
  income: number
  expense: number
}) {
  const goals = useGoals()
  const periods = usePeriods(month, isCurrent)
  const [editing, setEditing] = useState<MoneySource | null>(null)

  const incomeGoal = activeLinked(goals, 'money.income.month')
  const capGoal = activeLinked(goals, 'money.expense.cap.month')

  /** Target del mese: quello in vigore se è il mese corrente, altrimenti quello registrato nello storico. */
  const targetFor = (g: Goal | undefined): number | null => {
    if (!g || g.targetValue == null) return null
    if (isCurrent) return euroCents(g.targetValue)
    const p = periods.find((x) => x.goalId === g.id)
    return p ? euroCents(p.target) : null
  }
  const incomeTarget = targetFor(incomeGoal)
  const capTarget = targetFor(capGoal)

  if (!isCurrent && incomeTarget == null && capTarget == null) return null

  return (
    <Card>
      <CardHeader
        title="Obiettivi del mese"
        subtitle={
          isCurrent ? (
            'Si rinnovano ogni mese'
          ) : (
            <span className="inline-block first-letter:uppercase">{formatMonth(month)}</span>
          )
        }
        action={
          <Link
            to="/obiettivi"
            className="touch-target flex items-center gap-0.5 text-sm font-medium text-muted hover:text-text"
          >
            Obiettivi <ChevronRight className="size-4" />
          </Link>
        }
      />
      <div className="grid gap-5">
        <GoalRow
          label="Entrate"
          value={income}
          target={incomeTarget}
          color="money"
          isCurrent={isCurrent}
          goal={incomeGoal}
          onEdit={() => setEditing('money.income.month')}
          footer={(v, t) => (v >= t ? 'Obiettivo raggiunto 🎉' : `Mancano ${formatEuro(t - v)}`)}
        />
        <GoalRow
          label="Tetto uscite"
          value={expense}
          target={capTarget}
          color={capTarget ? CAP_TONE_TOKEN[limitTone(expense, capTarget, false)] : 'money'}
          isCurrent={isCurrent}
          goal={capGoal}
          onEdit={() => setEditing('money.expense.cap.month')}
          badge={capTarget != null && expense > capTarget ? 'Tetto superato' : undefined}
          footer={(v, t) =>
            v > t
              ? `Superato di ${formatEuro(v - t)}`
              : v === t
                ? 'Tetto raggiunto'
                : `Restano ${formatEuro(t - v)} (${Math.round((v / t) * 100)}% usato)`
          }
        />
      </div>
      <MoneyGoalSheet
        source={editing}
        goal={editing === 'money.income.month' ? incomeGoal : capGoal}
        onClose={() => setEditing(null)}
      />
    </Card>
  )
}

function GoalRow({
  label,
  value,
  target,
  color,
  isCurrent,
  goal,
  onEdit,
  footer,
  badge,
}: {
  label: string
  value: number
  target: number | null
  color: 'money' | 'warning' | 'danger'
  isCurrent: boolean
  goal: Goal | undefined
  onEdit: () => void
  footer: (value: number, target: number) => string
  badge?: string
}) {
  if (target == null) {
    if (!isCurrent) return null
    return (
      <div className="flex items-center gap-3">
        <div className="flex-1">
          <div className="font-medium">{label}</div>
          <div className="text-sm text-muted">Nessun obiettivo impostato</div>
        </div>
        <Button size="sm" variant="secondary" icon={<Plus className="size-4" />} onClick={onEdit}>
          Imposta
        </Button>
      </div>
    )
  }
  return (
    <div>
      <div className="mb-1.5 flex flex-wrap items-center gap-x-2 gap-y-1">
        <span className="font-medium">{label}</span>
        {badge && <Badge token="danger">{badge}</Badge>}
        <span className="ml-auto text-sm tabular-nums">
          <b>{formatEuro(value)}</b> <span className="text-muted">/ {formatEuro(target)}</span>
        </span>
        {isCurrent && goal && (
          <IconButton
            label={`Modifica obiettivo ${label.toLowerCase()}`}
            size="sm"
            variant="ghost"
            onClick={onEdit}
          >
            <Pencil className="size-4" />
          </IconButton>
        )}
      </div>
      <ProgressBar value={target > 0 ? value / target : 0} color={color} label={label} />
      <p className="mt-1.5 text-xs text-muted">{footer(value, target)}</p>
    </div>
  )
}

function MoneyGoalSheet({
  source,
  goal,
  onClose,
}: {
  source: MoneySource | null
  goal: Goal | undefined
  onClose: () => void
}) {
  return (
    <Sheet
      open={source !== null}
      onClose={onClose}
      title={source ? SOURCE_META[source].defaultTitle : ''}
    >
      {source && (
        <SheetBody
          key={`${source}-${goal?.id ?? 'new'}`}
          source={source}
          goal={goal}
          onDone={onClose}
        />
      )}
    </Sheet>
  )
}

function SheetBody({
  source,
  goal,
  onDone,
}: {
  source: MoneySource
  goal: Goal | undefined
  onDone: () => void
}) {
  const toast = useToast()
  const [text, setText] = useState(
    goal?.targetValue != null ? formatEuro(euroCents(goal.targetValue)).replace(/\s?€/, '') : '',
  )
  const [error, setError] = useState<string | null>(null)
  const cap = source === 'money.expense.cap.month'

  const save = async (e: React.FormEvent) => {
    e.preventDefault()
    const cents = parseEuro(text)
    if (cents == null || cents <= 0) return setError('Inserisci un importo valido.')
    await saveMoneyGoal(source, cents / 100, goal)
    toast.show(goal ? 'Obiettivo aggiornato' : 'Obiettivo creato: lo trovi anche in Obiettivi', {
      kind: 'success',
    })
    onDone()
  }

  const deactivate = async () => {
    if (!goal) return
    await setStatus(goal, 'abandoned')
    toast.show('Obiettivo disattivato (resta nell’archivio di Obiettivi)', {
      action: { label: 'Annulla', onClick: () => setStatus(goal, 'active') },
    })
    onDone()
  }

  return (
    <form onSubmit={save} className="grid gap-4">
      <TextField
        label={SOURCE_META[source].targetLabel}
        inputMode="decimal"
        autoFocus
        value={text}
        placeholder={cap ? '600' : '1.500'}
        onChange={(e) => {
          setText(e.target.value)
          setError(null)
        }}
      />
      <p className="text-sm text-muted">
        {cap
          ? 'Vale per tutte le uscite del mese. La barra diventa gialla all’80% e rossa al 100%; quando lo superi ricevi un avviso.'
          : 'La barra si riempie con le entrate del mese.'}{' '}
        Si rinnova ogni mese e tiene lo storico dei mesi raggiunti o mancati. È lo stesso obiettivo
        che vedi nella sezione Obiettivi (medio termine).
      </p>
      {error && <p className="text-sm text-danger">{error}</p>}
      <Button type="submit" size="lg">
        {goal ? 'Salva' : 'Imposta obiettivo'}
      </Button>
      {goal && (
        <Button type="button" variant="ghost" onClick={deactivate}>
          Disattiva obiettivo
        </Button>
      )}
    </form>
  )
}
