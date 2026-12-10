import { useState } from 'react'
import { Footprints } from 'lucide-react'
import { Card, EmptyState } from '@/components/ui'
import type { Run } from '@/db/types'
import { useToday } from '@/lib/useToday'
import { useRuns } from './api'
import { KmChartCard, RankingCard, RecentRunsCard, RunHeroCard, RunRecordsCard } from './CorsaCards'
import { RunForm } from './RunForm'

export function CorsaTab() {
  const today = useToday()
  const runs = useRuns()
  const [form, setForm] = useState<{ run?: Run } | null>(null)

  if (runs === undefined) return null
  const add = () => setForm({})
  const open = (run: Run) => setForm({ run })

  return (
    <>
      <div className="grid grid-flow-row-dense gap-4 md:grid-cols-2 xl:grid-cols-3">
        <RunHeroCard runs={runs} today={today} onAdd={add} />
        {runs.length === 0 ? (
          <Card className="xl:col-span-2">
            <EmptyState
              icon={<Footprints className="size-7" />}
              title="Nessuna corsa registrata"
              description="Qui troverai il grafico dei km per settimana, mese e anno, la classifica delle corse con 🥇🥈🥉 e i tuoi record."
              actionLabel="Aggiungi corsa"
              onAction={add}
            />
          </Card>
        ) : (
          <>
            <KmChartCard runs={runs} today={today} onOpenRun={open} className="md:col-span-2" />
            <RunRecordsCard runs={runs} />
            <RankingCard runs={runs} today={today} onOpenRun={open} />
            <RecentRunsCard runs={runs} onOpenRun={open} />
          </>
        )}
      </div>
      <RunForm open={form !== null} run={form?.run} onClose={() => setForm(null)} />
    </>
  )
}
