import { useCallback, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Scale } from 'lucide-react'
import { Card, EmptyState } from '@/components/ui'
import type { GoalHorizon, ID, WeightEntry } from '@/db/types'
import { useToday } from '@/lib/useToday'
import { useGoals } from '@/features/obiettivi/api'
import { GoalDetail } from '@/features/obiettivi/GoalDetail'
import { GoalForm, type GoalFormState } from '@/features/obiettivi/GoalForm'
import { childHorizon, childrenMap } from '@/features/obiettivi/stats'
import { useNutritionPlan } from '../alimentazione/api'
import { useWeights } from './api'
import { FitnessGoals } from './FitnessGoals'
import { dailyWeights } from './stats'
import { WeightChartCard, WeightHeroCard, WeightListCard } from './WeightCards'
import { GoalWeightSheet, WeightForm } from './WeightForm'

/** Fonte proposta per un nuovo obiettivo fitness, in base all'orizzonte. */
const SOURCE_FOR: Record<GoalHorizon, GoalFormState['source']> = {
  short: 'fitness.workoutsPerWeek',
  medium: 'fitness.weight',
  long: 'fitness.weight',
}

export function PesoTab() {
  const today = useToday()
  const entries = useWeights()
  const { settings, plan } = useNutritionPlan(today)
  const goals = useGoals()
  const [params, setParams] = useSearchParams()
  const [form, setForm] = useState<{ entry?: WeightEntry } | null>(null)
  const [goalSheet, setGoalSheet] = useState(false)
  const [goalForm, setGoalForm] = useState<GoalFormState | null>(null)

  const children = useMemo(() => childrenMap(goals), [goals])
  const byId = useMemo(() => new Map(goals.map((g) => [g.id, g])), [goals])
  const selectedId = params.get('obiettivo')
  const selected = selectedId ? byId.get(selectedId) : undefined

  const select = useCallback(
    (id: ID) => setParams({ tab: 'peso', obiettivo: id }, { replace: !!params.get('obiettivo') }),
    [params, setParams],
  )
  const closeDetail = useCallback(() => {
    if (window.history.state?.idx > 0) window.history.back()
    else setParams({ tab: 'peso' }, { replace: true })
  }, [setParams])

  if (entries === undefined) return null
  const daily = dailyWeights(entries)
  const goalKg = settings.goalWeightKg
  const last = daily[daily.length - 1]

  return (
    <>
      <div className="grid grid-flow-row-dense gap-4 md:grid-cols-2 xl:grid-cols-3">
        {daily.length ? (
          <WeightChartCard daily={daily} goalKg={goalKg} today={today} className="md:col-span-2" />
        ) : (
          <Card className="md:col-span-2">
            <EmptyState
              icon={<Scale className="size-7" />}
              title="Nessuna pesata"
              description="Qui vedrai il grafico del peso con zoom per giorni, settimane e mesi, la media mobile a 7 giorni, la linea dell’obiettivo e la data stimata di arrivo."
              actionLabel="Aggiungi peso"
              onAction={() => setForm({})}
            />
          </Card>
        )}
        <WeightHeroCard
          daily={daily}
          goalKg={goalKg}
          targetKcal={plan?.target ?? null}
          today={today}
          onAdd={() => setForm({})}
          onGoal={() => setGoalSheet(true)}
        />
        <FitnessGoals
          goals={goals}
          children={children}
          byId={byId}
          today={today}
          selectedId={selectedId}
          onSelect={select}
          onAdd={(h) => setGoalForm({ horizon: h, area: 'fitness', source: SOURCE_FOR[h] })}
        />
        {entries.length > 0 && (
          <WeightListCard entries={entries} daily={daily} onOpen={(e) => setForm({ entry: e })} />
        )}
      </div>

      <WeightForm
        open={form !== null}
        entry={form?.entry}
        previousKg={last?.kg ?? null}
        onClose={() => setForm(null)}
      />
      <GoalWeightSheet
        open={goalSheet}
        onClose={() => setGoalSheet(false)}
        goalKg={goalKg}
        goalDate={settings.goalDate}
      />
      {selected && (
        <GoalDetail
          key={selected.id}
          goal={selected}
          children={children}
          byId={byId}
          today={today}
          onClose={closeDetail}
          onSelect={select}
          onEdit={(g) => setGoalForm({ goal: g })}
          onAddChild={(g) =>
            setGoalForm({ parentId: g.id, horizon: childHorizon(g.horizon), area: g.area })
          }
        />
      )}
      <GoalForm state={goalForm} goals={goals} onClose={() => setGoalForm(null)} />
    </>
  )
}
