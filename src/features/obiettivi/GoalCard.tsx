import { CornerDownRight, GitBranch, Timer } from 'lucide-react'
import { Badge, ProgressBar } from '@/components/ui'
import type { DayKey, Goal, ID } from '@/db/types'
import { formatDate } from '@/lib/dates'
import { cn } from '@/lib/cn'
import {
  AREA_META,
  countedChildren,
  daysLeft,
  daysLeftLabel,
  goalProgress,
  HORIZON_META,
  isOverdue,
  progressCount,
  type ChildrenMap,
} from './stats'
import { progressText } from './format'
import { CAP_TONE_TOKEN, capExceeded, capTone, capUsage, isCap, isMonthlyMoney } from './linked'

export function GoalCard({
  goal,
  children,
  byId,
  today,
  selected,
  onSelect,
}: {
  goal: Goal
  children: ChildrenMap
  byId: Map<ID, Goal>
  today: DayKey
  selected: boolean
  onSelect: () => void
}) {
  const p = goalProgress(goal, children)
  const count = progressCount(goal, children)
  const left = daysLeft(goal, today)
  const overdue = isOverdue(goal, today)
  const parent = goal.parentId ? byId.get(goal.parentId) : undefined
  const kids = countedChildren(goal.id, children).length
  const meta = HORIZON_META[goal.horizon]
  const cap = isCap(goal) && goal.status === 'active'

  return (
    <button
      type="button"
      onClick={onSelect}
      aria-current={selected || undefined}
      className={cn(
        'block w-full rounded-card bg-surface p-4 text-left shadow-soft transition hover:brightness-[0.99] active:scale-[0.99]',
        selected && 'ring-2 ring-accent',
      )}
    >
      <div className="mb-2 flex flex-wrap items-center gap-1.5">
        <Badge token={AREA_META[goal.area].token}>{AREA_META[goal.area].label}</Badge>
        {isMonthlyMoney(goal) && goal.status === 'active' && <Badge>Mensile</Badge>}
        {cap && capExceeded(goal) && <Badge token="danger">Tetto superato</Badge>}
        {overdue && <Badge token="danger">In ritardo</Badge>}
        {goal.status === 'abandoned' && <Badge>Abbandonato</Badge>}
        {goal.status === 'active' && left != null && !overdue && (
          <span className="ml-auto inline-flex items-center gap-1 text-xs font-medium text-muted">
            <Timer className="size-3.5" aria-hidden />
            {daysLeftLabel(left)}
          </span>
        )}
        {goal.status === 'completed' && goal.completedAt && (
          <span className="ml-auto text-xs font-medium text-success">
            Completato il {formatDate(goal.completedAt.slice(0, 10))}
          </span>
        )}
      </div>
      <h3 className="leading-snug font-semibold">{goal.title}</h3>
      {parent && (
        <p className="mt-1 flex items-center gap-1 truncate text-xs text-muted">
          <CornerDownRight className="size-3.5 shrink-0" aria-hidden />
          <span className="truncate">{parent.title}</span>
        </p>
      )}
      <div className="mt-3 flex items-center gap-3">
        <ProgressBar
          value={cap ? capUsage(goal) : p}
          color={cap ? CAP_TONE_TOKEN[capTone(goal)] : meta.token}
          height="sm"
          className="flex-1"
          label={cap ? 'Tetto usato' : 'Progresso'}
        />
        <span className="shrink-0 text-sm font-semibold tabular-nums">
          {count ? `${count.done}/${count.total}` : progressText(goal, p)}
        </span>
      </div>
      {kids > 0 && (
        <p className="mt-2 flex items-center gap-1 text-xs text-muted">
          <GitBranch className="size-3.5" aria-hidden />
          {kids === 1 ? '1 sotto-obiettivo' : `${kids} sotto-obiettivi`} · {Math.round(p * 100)}%
        </p>
      )}
    </button>
  )
}
