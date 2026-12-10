import { useState } from 'react'
import { Plus, Target } from 'lucide-react'
import { Badge, Button, Card, CardHeader, SegmentedControl } from '@/components/ui'
import type { DayKey, Goal, GoalHorizon, ID } from '@/db/types'
import { cn } from '@/lib/cn'
import { tokenVar } from '@/theme/tokens'
import { GoalCard } from '@/features/obiettivi/GoalCard'
import { HORIZON_META, HORIZONS, sortGoals, type ChildrenMap } from '@/features/obiettivi/stats'

/**
 * Obiettivi con area Fitness, divisi per orizzonte. Sono gli stessi record di Obiettivi
 * (dove hanno il badge "Fitness"): qui sono solo filtrati.
 */
export function FitnessGoals({
  goals,
  children,
  byId,
  today,
  selectedId,
  onSelect,
  onAdd,
}: {
  goals: Goal[]
  children: ChildrenMap
  byId: Map<ID, Goal>
  today: DayKey
  selectedId: ID | null
  onSelect: (id: ID) => void
  onAdd: (h: GoalHorizon) => void
}) {
  const [mobileHorizon, setMobileHorizon] = useState<GoalHorizon>('short')
  const active = sortGoals(goals.filter((g) => g.area === 'fitness' && g.status === 'active'))
  const done = goals.filter((g) => g.area === 'fitness' && g.status === 'completed').length

  return (
    <Card className="col-span-full">
      <CardHeader
        title="Obiettivi fitness"
        subtitle={
          done
            ? `${active.length} attivi · ${done} completati (in Obiettivi → Archivio)`
            : 'Gli stessi di Obiettivi, con il progresso letto da peso, calorie, scheda e corsa'
        }
        icon={<Target className="size-5 text-fitness" />}
        action={
          <Button size="sm" icon={<Plus className="size-4" />} onClick={() => onAdd(mobileHorizon)}>
            Nuovo
          </Button>
        }
      />
      <SegmentedControl<GoalHorizon>
        ariaLabel="Orizzonte"
        className="mb-4 w-full md:hidden"
        value={mobileHorizon}
        onChange={setMobileHorizon}
        options={HORIZONS.map((h) => ({
          value: h,
          label: `${HORIZON_META[h].short} (${active.filter((g) => g.horizon === h).length})`,
        }))}
      />
      <div className="grid gap-5 md:grid-cols-3">
        {HORIZONS.map((h) => {
          const list = active.filter((g) => g.horizon === h)
          const meta = HORIZON_META[h]
          return (
            <section
              key={h}
              aria-label={meta.label}
              className={cn('min-w-0', h !== mobileHorizon && 'hidden md:block')}
            >
              <header className="mb-3 hidden items-center gap-2 md:flex">
                <span
                  className="size-2.5 rounded-full"
                  style={{ background: tokenVar(meta.token) }}
                />
                <h3 className="font-semibold">{meta.label}</h3>
                <span className="text-sm text-muted tabular-nums">{list.length}</span>
                <Badge token={meta.token} className="ml-auto">
                  {meta.priority}
                </Badge>
              </header>
              <div className="grid gap-3">
                {list.map((g) => (
                  <div key={g.id} className="rounded-card ring-1 ring-border">
                    <GoalCard
                      goal={g}
                      children={children}
                      byId={byId}
                      today={today}
                      selected={g.id === selectedId}
                      onSelect={() => onSelect(g.id)}
                    />
                  </div>
                ))}
                <button
                  type="button"
                  onClick={() => onAdd(h)}
                  className="flex min-h-12 items-center justify-center gap-2 rounded-card border-2 border-dashed border-border text-sm font-medium text-muted transition hover:border-accent hover:text-text"
                >
                  <Plus className="size-4" /> Aggiungi a {meta.short.toLowerCase()} termine
                </button>
              </div>
            </section>
          )
        })}
      </div>
    </Card>
  )
}
