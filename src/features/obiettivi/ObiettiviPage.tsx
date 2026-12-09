import { useCallback, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Plus, Target } from 'lucide-react'
import { Badge, Button, EmptyState, SegmentedControl } from '@/components/ui'
import { PageHeader } from '@/app/PageHeader'
import type { Goal, GoalArea, GoalHorizon, ID } from '@/db/types'
import { cn } from '@/lib/cn'
import { useToday } from '@/lib/useToday'
import { tokenVar } from '@/theme/tokens'
import { useGoals } from './api'
import { GoalCard } from './GoalCard'
import { GoalDetail } from './GoalDetail'
import { GoalForm, type GoalFormState } from './GoalForm'
import {
  AREA_META,
  AREAS,
  childHorizon,
  childrenMap,
  HORIZON_META,
  HORIZONS,
  sortGoals,
} from './stats'

type View = 'active' | 'archive'

export default function ObiettiviPage() {
  const today = useToday()
  const goals = useGoals()
  const [params, setParams] = useSearchParams()
  const [view, setView] = useState<View>('active')
  const [area, setArea] = useState<GoalArea | 'all'>('all')
  const [mobileHorizon, setMobileHorizon] = useState<GoalHorizon>('short')
  const [form, setForm] = useState<GoalFormState | null>(null)

  const selectedId = params.get('id')
  const select = useCallback(
    (id: ID | null) => {
      const replace = !!params.get('id') && !!id
      setParams(id ? { id } : {}, { replace })
    },
    [params, setParams],
  )
  const close = useCallback(() => {
    // se il dettaglio è stato aperto da questa pagina torno indietro, così il "back" del telefono resta coerente
    if (window.history.state?.idx > 0) window.history.back()
    else setParams({}, { replace: true })
  }, [setParams])

  const children = useMemo(() => childrenMap(goals), [goals])
  const byId = useMemo(() => new Map(goals.map((g) => [g.id, g])), [goals])
  const selected = selectedId ? byId.get(selectedId) : undefined

  const filtered = goals.filter((g) => area === 'all' || g.area === area)
  const active = sortGoals(filtered.filter((g) => g.status === 'active'))
  const archived = filtered
    .filter((g) => g.status !== 'active')
    .sort((a, b) => (b.completedAt ?? b.updatedAt).localeCompare(a.completedAt ?? a.updatedAt))
  const usedAreas = AREAS.filter((a) => goals.some((g) => g.area === a))

  const card = (g: Goal) => (
    <GoalCard
      key={g.id}
      goal={g}
      children={children}
      byId={byId}
      today={today}
      selected={g.id === selectedId}
      onSelect={() => select(g.id)}
    />
  )

  return (
    <>
      <PageHeader title="Obiettivi" />

      {goals.length === 0 ? (
        <EmptyState
          icon={<Target className="size-7" />}
          title="Nessun obiettivo"
          description="Crea obiettivi a breve, medio e lungo termine. Quelli lunghi possono contenere obiettivi più corti e ne mostrano il progresso aggregato."
          actionLabel="Crea il primo obiettivo"
          onAction={() => setForm({ horizon: 'short' })}
        />
      ) : (
        <>
          <div className="mb-5 flex flex-wrap items-center gap-3">
            <SegmentedControl<View>
              ariaLabel="Vista"
              value={view}
              onChange={setView}
              options={[
                {
                  value: 'active',
                  label: `Attivi (${goals.filter((g) => g.status === 'active').length})`,
                },
                { value: 'archive', label: 'Archivio' },
              ]}
            />
            {usedAreas.length > 1 && (
              <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filtra per area">
                <AreaChip active={area === 'all'} onClick={() => setArea('all')}>
                  Tutte
                </AreaChip>
                {usedAreas.map((a) => (
                  <AreaChip
                    key={a}
                    active={area === a}
                    color={tokenVar(AREA_META[a].token)}
                    onClick={() => setArea(a)}
                  >
                    {AREA_META[a].label}
                  </AreaChip>
                ))}
              </div>
            )}
            <Button
              className="ml-auto"
              icon={<Plus className="size-4" />}
              onClick={() => setForm({ horizon: mobileHorizon })}
            >
              Nuovo obiettivo
            </Button>
          </div>

          {view === 'active' ? (
            <>
              {/* Telefono: 3 tab */}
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
                        <h2 className="text-lg font-semibold">{meta.label}</h2>
                        <span className="text-sm text-muted tabular-nums">{list.length}</span>
                        <Badge token={meta.token} className="ml-auto">
                          {meta.priority}
                        </Badge>
                      </header>
                      <p className="mb-3 text-xs text-muted">{meta.span}</p>
                      <div className="grid gap-3">
                        {list.map(card)}
                        <button
                          type="button"
                          onClick={() => setForm({ horizon: h })}
                          className="flex min-h-12 items-center justify-center gap-2 rounded-card border-2 border-dashed border-border text-sm font-medium text-muted transition hover:border-accent hover:text-text"
                        >
                          <Plus className="size-4" /> Aggiungi a {meta.short.toLowerCase()} termine
                        </button>
                      </div>
                    </section>
                  )
                })}
              </div>
            </>
          ) : archived.length === 0 ? (
            <EmptyState
              icon={<Target className="size-7" />}
              title="Archivio vuoto"
              description="Qui trovi gli obiettivi completati (con la data) e quelli abbandonati."
            />
          ) : (
            <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">{archived.map(card)}</div>
          )}
        </>
      )}

      {selected && (
        <GoalDetail
          key={selected.id}
          goal={selected}
          children={children}
          byId={byId}
          today={today}
          onClose={close}
          onSelect={(id) => select(id)}
          onEdit={(g) => setForm({ goal: g })}
          onAddChild={(g) => setForm({ parentId: g.id, horizon: childHorizon(g.horizon) })}
        />
      )}

      <GoalForm
        state={form}
        goals={goals}
        onClose={() => setForm(null)}
        onSaved={(g) => {
          if (!form?.goal && !form?.parentId) {
            setView('active')
            setMobileHorizon(g.horizon)
          }
        }}
      />
    </>
  )
}

function AreaChip({
  active,
  color,
  onClick,
  children,
}: {
  active: boolean
  color?: string
  onClick: () => void
  children: React.ReactNode
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={cn(
        'flex min-h-9 items-center gap-1.5 rounded-full px-3.5 text-sm font-medium transition',
        active ? 'bg-surface-strong text-on-strong' : 'bg-surface text-muted hover:text-text',
      )}
    >
      {color && <span className="size-2 rounded-full" style={{ background: color }} />}
      {children}
    </button>
  )
}
