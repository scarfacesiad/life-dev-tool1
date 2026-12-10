import { useState } from 'react'
import {
  Bar,
  BarChart,
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import {
  AlertTriangle,
  CalendarCheck,
  ChartColumn,
  ClipboardCopy,
  Flame,
  Info,
  Plus,
  Repeat,
  Save,
  Target,
  Trash2,
  UserRound,
} from 'lucide-react'
import {
  Badge,
  Button,
  Card,
  CardHeader,
  EmptyState,
  IconButton,
  Menu,
  ProgressRing,
  SegmentedControl,
} from '@/components/ui'
import { axisProps, barCursor, gridProps } from '@/components/charts/chartProps'
import { TooltipBox } from '@/components/charts/TooltipBox'
import type { DayKey, FoodLog, MealSlot, MealTemplate, WeightEntry } from '@/db/types'
import { cn } from '@/lib/cn'
import {
  addDaysKey,
  formatDate,
  formatDayLong,
  relativeDayLabel,
  WEEKDAY_LETTER,
  weekdayOf,
} from '@/lib/dates'
import { formatNumber } from '@/lib/numbers'
import { toneTextClass } from '@/lib/status'
import { tokenVar } from '@/theme/tokens'
import {
  activityLabel,
  kcalMessage,
  kcalTone,
  MAX_WEEKLY_LOSS_RATIO,
  PROTEIN_G_PER_KG,
  FAT_SHARE,
  type CompleteProfile,
  type NutritionPlan,
  type NutritionProfile,
} from './calc'
import { formatGrams, formatKcal, formatQuantity, MACROS, TONE_TOKEN } from './format'
import { dailyKcal, MEAL_LABEL, sumMacros, weekNutrition, type Totals } from './stats'

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`

// ---------- Riepilogo del giorno ----------

export function SummaryCard({
  day,
  today,
  totals,
  plan,
  onSetup,
  className,
}: {
  day: DayKey
  today: DayKey
  totals: Totals
  plan: NutritionPlan | null
  onSetup: () => void
  className?: string
}) {
  const target = plan?.target ?? null
  const tone = kcalTone(totals.kcal, target)
  const remaining = target != null ? target - totals.kcal : null
  const macroTargets = plan ? { protein: plan.protein, carbs: plan.carbs, fat: plan.fat } : null

  return (
    <Card className={cn('flex flex-col', className)}>
      <CardHeader
        title={`Calorie · ${relativeDayLabel(day, today).toLowerCase()}`}
        icon={<Flame className="size-5 text-fitness" />}
        action={plan?.isManual && <Badge token="text-muted">Target manuale</Badge>}
      />
      <div className="flex items-center gap-5">
        <ProgressRing
          value={target ? totals.kcal / target : 0}
          size={148}
          stroke={14}
          color={TONE_TOKEN[tone]}
          label={
            target
              ? `${formatKcal(totals.kcal)} mangiate su ${formatKcal(target)}`
              : `${formatKcal(totals.kcal)} mangiate`
          }
        >
          <div className="text-center leading-tight">
            <div className="text-3xl font-bold tracking-tight tabular-nums">
              {formatNumber(totals.kcal, 0)}
            </div>
            <div className="text-xs text-muted">
              {target ? `di ${formatNumber(target, 0)} kcal` : 'kcal'}
            </div>
          </div>
        </ProgressRing>
        <div className="min-w-0 flex-1">
          {remaining != null ? (
            <>
              <div className="text-sm text-muted">
                {remaining >= 0 ? 'Rimanenti' : 'Oltre il target'}
              </div>
              <div
                className={cn(
                  'mt-1 text-3xl leading-none font-bold tracking-tight tabular-nums',
                  remaining < 0 && 'text-danger',
                )}
              >
                {formatNumber(Math.abs(remaining), 0)}
                <span className="ml-1 text-base font-semibold">kcal</span>
              </div>
              <p className={cn('mt-2 text-sm font-medium', toneTextClass[tone])}>
                {kcalMessage(totals.kcal, target)}
              </p>
            </>
          ) : (
            <>
              <p className="text-sm text-muted">
                Imposta il profilo per sapere quante calorie ti servono.
              </p>
              <Button
                size="sm"
                className="mt-3"
                icon={<UserRound className="size-4" />}
                onClick={onSetup}
              >
                Calcola il target
              </Button>
            </>
          )}
        </div>
      </div>

      <div className="mt-6 grid gap-3">
        {MACROS.map((m) => {
          const value = totals[m.key]
          const goal = macroTargets?.[m.key] ?? null
          return (
            <div key={m.key}>
              <div className="mb-1 flex items-baseline justify-between gap-2 text-sm">
                <span className="flex items-center gap-1.5 font-medium">
                  <span
                    className="size-2.5 rounded-full"
                    style={{ background: m.color }}
                    aria-hidden
                  />
                  {m.label}
                </span>
                <span className="tabular-nums">
                  <span className="font-semibold">{formatNumber(value, 0)}</span>
                  <span className="text-muted">{goal != null ? ` / ${goal} g` : ' g'}</span>
                </span>
              </div>
              <div
                role="progressbar"
                aria-label={m.label}
                aria-valuemin={0}
                aria-valuemax={goal ?? undefined}
                aria-valuenow={Math.round(value)}
                className="h-2.5 overflow-hidden rounded-full bg-surface-muted"
              >
                <div
                  className="h-full rounded-full transition-[width] duration-500"
                  style={{
                    width: `${goal ? Math.min(100, (value / goal) * 100) : value > 0 ? 100 : 0}%`,
                    background: m.color,
                  }}
                />
              </div>
            </div>
          )
        })}
      </div>
    </Card>
  )
}

// ---------- Pasto ----------

export function MealCard({
  meal,
  logs,
  yesterdayLogs,
  templates,
  onAdd,
  onOpenLog,
  onCopyYesterday,
  onSaveTemplate,
  onApplyTemplate,
  onClear,
  className,
}: {
  meal: MealSlot
  logs: FoodLog[]
  yesterdayLogs: FoodLog[]
  templates: MealTemplate[]
  onAdd: () => void
  onOpenLog: (l: FoodLog) => void
  onCopyYesterday: () => void
  onSaveTemplate: () => void
  onApplyTemplate: (t: MealTemplate) => void
  onClear: () => void
  className?: string
}) {
  const total = sumMacros(logs)
  const menu = [
    ...(yesterdayLogs.length
      ? [
          {
            label: `Copia da ieri (${formatKcal(sumMacros(yesterdayLogs).kcal)})`,
            icon: <ClipboardCopy className="size-4" />,
            onSelect: onCopyYesterday,
          },
        ]
      : []),
    ...(logs.length
      ? [
          {
            label: 'Salva come pasto ricorrente',
            icon: <Save className="size-4" />,
            onSelect: onSaveTemplate,
          },
          {
            label: 'Svuota il pasto',
            icon: <Trash2 className="size-4" />,
            onSelect: onClear,
            danger: true,
          },
        ]
      : []),
  ]

  return (
    <Card variant="muted" className={cn('flex flex-col p-4', className)}>
      <div className="flex items-center gap-2">
        <div className="min-w-0 flex-1">
          <h3 className="text-base leading-tight font-semibold">{MEAL_LABEL[meal]}</h3>
          <p className="mt-0.5 text-sm text-muted tabular-nums">
            {logs.length ? formatKcal(total.kcal) : 'Niente ancora'}
          </p>
        </div>
        {menu.length > 0 && <Menu items={menu} label={`Altre azioni: ${MEAL_LABEL[meal]}`} />}
        <IconButton label={`Aggiungi a ${MEAL_LABEL[meal]}`} variant="primary" onClick={onAdd}>
          <Plus className="size-5" />
        </IconButton>
      </div>

      {logs.length > 0 && (
        <ul className="-mx-2 mt-2 grid">
          {logs.map((l) => (
            <li key={l.id}>
              <button
                type="button"
                onClick={() => onOpenLog(l)}
                className="flex min-h-12 w-full items-center gap-3 rounded-2xl px-2 py-1.5 text-left transition hover:bg-surface"
              >
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium">{l.name}</span>
                  <span className="block text-xs text-muted">
                    {formatQuantity(l.quantity, l.unit)}
                    {l.protein != null && ` · P ${formatGrams(l.protein)}`}
                  </span>
                </span>
                <span className="shrink-0 text-sm font-semibold tabular-nums">
                  {formatNumber(l.kcal, 0)}
                  <span className="ml-0.5 text-xs font-normal text-muted">kcal</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}

      {logs.length === 0 && (templates.length > 0 || yesterdayLogs.length > 0) && (
        <div className="mt-3 flex flex-wrap gap-2">
          {templates.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => onApplyTemplate(t)}
              className="flex min-h-10 items-center gap-1.5 rounded-full bg-surface px-3.5 text-sm font-medium shadow-soft transition hover:brightness-97"
            >
              <Repeat className="size-4 text-fitness" aria-hidden />
              {t.name}
              <span className="text-xs text-muted tabular-nums">
                {formatNumber(sumMacros(t.items).kcal, 0)} kcal
              </span>
            </button>
          ))}
          {yesterdayLogs.length > 0 && (
            <button
              type="button"
              onClick={onCopyYesterday}
              className="flex min-h-10 items-center gap-1.5 rounded-full bg-surface px-3.5 text-sm font-medium shadow-soft transition hover:brightness-97"
            >
              <ClipboardCopy className="size-4 text-muted" aria-hidden />
              Come ieri
              <span className="text-xs text-muted tabular-nums">
                {formatNumber(sumMacros(yesterdayLogs).kcal, 0)} kcal
              </span>
            </button>
          )}
        </div>
      )}
    </Card>
  )
}

// ---------- Storico ----------

type Range = 7 | 30

export function HistoryCard({
  logs,
  today,
  target,
  onPickDay,
  className,
}: {
  logs: FoodLog[]
  today: DayKey
  target: number | null
  onPickDay: (d: DayKey) => void
  className?: string
}) {
  const [range, setRange] = useState<Range>(7)
  const from = addDaysKey(today, -(range - 1))
  const data = dailyKcal(logs, from, today).map((d) => ({
    ...d,
    label: range === 7 ? WEEKDAY_LETTER[weekdayOf(d.day)] : d.day.slice(8).replace(/^0/, ''),
  }))
  const logged = data.filter((d) => d.logged)
  const closed = logged.filter((d) => d.day < today)
  const avg = closed.length ? closed.reduce((s, d) => s + d.kcal, 0) / closed.length : null
  const inTarget = target ? closed.filter((d) => d.kcal <= target).length : null
  const yMax = Math.max(target ?? 0, ...data.map((d) => d.kcal))

  return (
    <Card className={className}>
      <CardHeader
        title="Calorie"
        subtitle="per giorno"
        icon={<ChartColumn className="size-5 text-fitness" />}
        action={
          <SegmentedControl<'7' | '30'>
            size="sm"
            ariaLabel="Periodo"
            value={String(range) as '7' | '30'}
            onChange={(v) => setRange(Number(v) as Range)}
            options={[
              { value: '7', label: '7 giorni' },
              { value: '30', label: '30 giorni' },
            ]}
          />
        }
      />
      {logged.length === 0 ? (
        <p className="py-10 text-center text-sm text-muted">
          Gli ultimi {range} giorni non hanno ancora pasti registrati.
        </p>
      ) : (
        <div
          className="h-52"
          role="img"
          aria-label={`Calorie degli ultimi ${range} giorni${avg != null ? `, media ${formatKcal(avg)}` : ''}`}
        >
          <ResponsiveContainer>
            <BarChart
              data={data}
              margin={{ top: 16, right: 4, bottom: 0, left: 0 }}
              barCategoryGap="25%"
            >
              <CartesianGrid {...gridProps} />
              <XAxis
                dataKey="day"
                {...axisProps}
                interval={0}
                tickFormatter={(_, i) => {
                  const d = data[i]
                  if (!d) return ''
                  if (range === 7) return d.label
                  const n = Number(d.label)
                  return n === 1 || n % 5 === 0 ? d.label : ''
                }}
              />
              <YAxis
                {...axisProps}
                width={48}
                domain={[0, Math.ceil((yMax * 1.1) / 500) * 500]}
                tickFormatter={(v: number) => formatNumber(v, 0)}
              />
              <Tooltip
                cursor={barCursor}
                content={({ active, payload }) => {
                  if (!active || !payload?.length) return null
                  const d = payload[0].payload as (typeof data)[number]
                  const rows: Array<[string, string]> = [
                    ['Mangiate', d.logged ? formatKcal(d.kcal) : 'nessun pasto'],
                  ]
                  if (target && d.logged) {
                    const diff = d.kcal - target
                    rows.push([
                      diff > 0 ? 'Oltre il target' : 'Sotto il target',
                      formatKcal(Math.abs(diff)),
                    ])
                  }
                  return <TooltipBox title={formatDayLong(d.day)} rows={rows} />
                }}
              />
              {target && (
                <ReferenceLine
                  y={target}
                  stroke={tokenVar('text-muted')}
                  strokeDasharray="4 4"
                  label={{
                    value: `Target ${formatNumber(target, 0)}`,
                    position: 'insideTopRight',
                    fill: tokenVar('text-muted'),
                    fontSize: 11,
                  }}
                />
              )}
              <Bar
                dataKey="kcal"
                fill={tokenVar('fitness')}
                radius={[4, 4, 0, 0]}
                maxBarSize={range === 7 ? 36 : 14}
                animationDuration={350}
                className="cursor-pointer"
                onClick={(_, i) => data[i] && onPickDay(data[i].day)}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
      <div className="mt-4 grid grid-cols-2 gap-3">
        <Card variant="muted" className="p-4">
          <div className="text-sm opacity-60">Media</div>
          <div className="mt-1 text-2xl leading-none font-bold tabular-nums">
            {avg != null ? formatNumber(avg, 0) : '—'}
            {avg != null && <span className="ml-0.5 text-base font-semibold">kcal</span>}
          </div>
          <div className="mt-1 text-xs opacity-60">
            {closed.length
              ? `su ${plural(closed.length, 'giorno', 'giorni')} registrati`
              : 'giorni conclusi'}
          </div>
        </Card>
        <Card variant="muted" className="p-4">
          <div className="text-sm opacity-60">Entro il target</div>
          <div className="mt-1 text-2xl leading-none font-bold tabular-nums">
            {inTarget != null && closed.length ? `${inTarget}/${closed.length}` : '—'}
          </div>
          <div className="mt-1 text-xs opacity-60">{target ? 'giorni' : 'serve il profilo'}</div>
        </Card>
      </div>
      {logged.length > 0 && (
        <p className="mt-3 text-xs text-muted">
          Tocca una barra per aprire il diario di quel giorno.
        </p>
      )}
    </Card>
  )
}

// ---------- Settimana ----------

export function WeekCard({
  logs,
  day,
  today,
  plan,
  onPickDay,
  className,
}: {
  logs: FoodLog[]
  day: DayKey
  today: DayKey
  plan: NutritionPlan | null
  onPickDay: (d: DayKey) => void
  className?: string
}) {
  const target = plan?.target ?? null
  const w = weekNutrition(logs, day, today, target, plan?.tdee ?? null)
  const days = dailyKcal(logs, w.from, w.to)
  const current = w.from <= today && today <= w.to

  return (
    <Card className={className}>
      <CardHeader
        title={
          current
            ? 'Questa settimana'
            : `Settimana ${formatDate(w.from).slice(0, 5)} – ${formatDate(w.to).slice(0, 5)}`
        }
        icon={<CalendarCheck className="size-5 text-fitness" />}
      />
      <ul className="grid grid-cols-7 gap-1.5" aria-label="Giorni della settimana">
        {days.map((d) => {
          const closed = d.day < today
          const status = !d.logged
            ? 'empty'
            : !closed
              ? 'open'
              : target && d.kcal > target
                ? 'over'
                : 'ok'
          return (
            <li key={d.day}>
              <button
                type="button"
                onClick={() => onPickDay(d.day)}
                aria-label={`${formatDayLong(d.day)}: ${d.logged ? formatKcal(d.kcal) : 'nessun pasto'}`}
                className={cn(
                  'flex min-h-14 w-full flex-col items-center justify-center gap-0.5 rounded-2xl text-xs transition',
                  status === 'ok' && 'bg-success/15 font-semibold text-success',
                  status === 'over' && 'bg-danger/15 font-semibold text-danger',
                  (status === 'empty' || status === 'open') && 'bg-surface-muted text-muted',
                  d.day > today && 'opacity-50',
                  d.day === day && 'ring-2 ring-fitness/60',
                )}
              >
                <span>{WEEKDAY_LETTER[weekdayOf(d.day)]}</span>
                <span className="tabular-nums">
                  {d.logged ? formatNumber(d.kcal / 1000, 1) + 'k' : '·'}
                </span>
              </button>
            </li>
          )
        })}
      </ul>
      <div className="mt-4 grid grid-cols-3 gap-2 text-center">
        <div>
          <div className="text-2xl leading-none font-bold tabular-nums">
            {target && w.loggedDays ? `${w.inTarget}/${w.loggedDays}` : '—'}
          </div>
          <div className="mt-1 text-xs text-muted">entro target</div>
        </div>
        <div>
          <div className="text-2xl leading-none font-bold tabular-nums">
            {w.avgKcal != null ? formatNumber(w.avgKcal, 0) : '—'}
          </div>
          <div className="mt-1 text-xs text-muted">media kcal</div>
        </div>
        <div>
          <div
            className={cn(
              'text-2xl leading-none font-bold tabular-nums',
              w.deficit != null && w.deficit < 0 && 'text-danger',
            )}
          >
            {w.deficit != null
              ? `${w.deficit > 0 ? '−' : '+'}${formatNumber(Math.abs(w.deficit), 0)}`
              : '—'}
          </div>
          <div className="mt-1 text-xs text-muted">
            {w.estKg != null
              ? `${w.deficit! >= 0 ? 'deficit' : 'surplus'} ≈ ${formatNumber(Math.abs(w.estKg), 2)} kg`
              : 'deficit stimato'}
          </div>
        </div>
      </div>
      <p className="mt-4 flex items-start gap-1.5 text-xs text-muted">
        <Info className="mt-px size-3.5 shrink-0" aria-hidden />
        Contano i giorni già conclusi con almeno un alimento; il deficit è rispetto al fabbisogno
        {plan ? ` (${formatKcal(plan.tdee)})` : ''}.
      </p>
    </Card>
  )
}

// ---------- Fabbisogno ----------

export function PlanCard({
  profile,
  plan,
  weight,
  onEdit,
  onUseDate,
  onUseDeficit,
  className,
}: {
  profile: NutritionProfile
  plan: NutritionPlan | null
  weight: WeightEntry | null
  onEdit: () => void
  onUseDate: (d: DayKey) => void
  onUseDeficit: (kcal: number) => void
  className?: string
}) {
  if (!plan)
    return (
      <Card className={className}>
        <EmptyState
          icon={<Target className="size-7" />}
          title="Calcola il tuo fabbisogno"
          description="Età, sesso, altezza, peso e attività: calcolo metabolismo basale, fabbisogno giornaliero, target per dimagrire e proteine."
          actionLabel="Imposta il profilo"
          onAction={onEdit}
        />
      </Card>
    )

  const p = profile as CompleteProfile
  const g = plan.goal
  const row = (
    label: React.ReactNode,
    value: React.ReactNode,
    hint?: React.ReactNode,
    strong?: boolean,
  ) => (
    <div className="flex items-baseline justify-between gap-3 py-2">
      <span className="text-sm text-muted">
        {label}
        {hint && <span className="block text-xs">{hint}</span>}
      </span>
      <span className={cn('shrink-0 tabular-nums', strong ? 'text-xl font-bold' : 'font-semibold')}>
        {value}
      </span>
    </div>
  )

  return (
    <Card className={className}>
      <CardHeader
        title="Il tuo fabbisogno"
        subtitle={`${p.sex === 'm' ? 'Uomo' : 'Donna'} · ${p.age} anni · ${p.heightCm} cm · ${formatNumber(p.weightKg, 1)} kg`}
        icon={<Target className="size-5 text-fitness" />}
        action={
          <Button size="sm" variant="secondary" onClick={onEdit}>
            Modifica
          </Button>
        }
      />
      <div className="divide-y divide-border">
        {row('Metabolismo basale', formatKcal(plan.bmr))}
        {row(
          'Fabbisogno giornaliero',
          formatKcal(plan.tdee),
          `attività: ${activityLabel(p.activityFactor).toLowerCase()}`,
        )}
        {plan.isManual
          ? row('Target proposto', formatKcal(plan.proposedTarget))
          : row(
              'Deficit',
              plan.deficit ? `−${formatKcal(plan.deficit)}` : 'nessuno',
              plan.mode === 'maintain'
                ? 'peso obiettivo raggiunto: mantenimento'
                : plan.deficit
                  ? `circa ${formatNumber(plan.weeklyKg, 2)} kg a settimana`
                  : 'mantenimento',
            )}
        {row(
          plan.isManual ? 'Target (manuale)' : 'Target giornaliero',
          formatKcal(plan.target),
          plan.isManual ? `circa ${formatNumber(plan.weeklyKg, 2)} kg a settimana` : undefined,
          true,
        )}
        {row(
          'Proteine consigliate',
          `${plan.protein} g`,
          `${formatNumber(PROTEIN_G_PER_KG, 1)} g per kg`,
        )}
      </div>

      {g && (
        <div className="mt-3 rounded-2xl bg-surface-muted p-3 text-sm">
          <div className="font-semibold">
            Obiettivo {formatNumber(p.goalWeightKg!, 1)} kg · mancano {formatNumber(g.kgToGo, 1)} kg
          </div>
          <div className="mt-0.5 text-muted">
            {g.estimatedDate
              ? `Con questo target arrivi verso il ${formatDate(g.estimatedDate)}`
              : 'Senza deficit il peso non scende'}
            {p.goalDate && ` · data obiettivo ${formatDate(p.goalDate)}`}
          </div>
          {g.late && g.requiredDeficit != null && (
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <span className="text-muted">
                Per arrivarci in tempo serve un deficit di {formatKcal(g.requiredDeficit)} (
                {formatNumber(g.requiredWeeklyKg!, 2)} kg/settimana).
              </span>
              {!plan.isManual && (
                <Button size="sm" variant="light" onClick={() => onUseDeficit(g.requiredDeficit!)}>
                  Usa {formatNumber(g.requiredDeficit, 0)} kcal
                </Button>
              )}
            </div>
          )}
        </div>
      )}

      {plan.warnings.length > 0 && (
        <ul className="mt-3 grid gap-2">
          {plan.warnings.map((w) => (
            <li key={w.kind} className="rounded-2xl bg-warning/12 p-3 text-sm">
              <div className="flex items-start gap-2">
                <AlertTriangle className="mt-0.5 size-4 shrink-0 text-warning" aria-hidden />
                <span>{w.text}</span>
              </div>
              {(w.kind === 'goalTooFast' || w.kind === 'goalPast') && g?.suggestedDate && (
                <Button
                  size="sm"
                  variant="light"
                  className="mt-2 ml-6"
                  onClick={() => onUseDate(g.suggestedDate!)}
                >
                  Usa il {formatDate(g.suggestedDate)}
                </Button>
              )}
            </li>
          ))}
        </ul>
      )}

      <details className="group mt-3 rounded-2xl bg-surface-muted p-3 text-sm">
        <summary className="flex min-h-8 cursor-pointer list-none items-center gap-2 font-medium">
          <Info className="size-4 text-muted" aria-hidden />
          Come l'ho calcolato
          <span className="ml-auto text-muted transition group-open:rotate-90" aria-hidden>
            ›
          </span>
        </summary>
        <ol className="mt-2 grid list-decimal gap-2 pl-5 text-muted marker:text-text">
          <li>
            <b className="text-text">Metabolismo basale</b> (Mifflin-St Jeor): 10 ×{' '}
            {formatNumber(p.weightKg, 1)} kg + 6,25 × {p.heightCm} cm − 5 × {p.age} anni{' '}
            {p.sex === 'm' ? '+ 5' : '− 161'} = <b className="text-text">{formatKcal(plan.bmr)}</b>
          </li>
          <li>
            <b className="text-text">Fabbisogno</b>: metabolismo basale ×{' '}
            {formatNumber(p.activityFactor, 3)} ({activityLabel(p.activityFactor).toLowerCase()}) ={' '}
            <b className="text-text">{formatKcal(plan.tdee)}</b>
          </li>
          <li>
            <b className="text-text">Target</b>:{' '}
            {plan.isManual
              ? `impostato a mano (proposto: ${formatKcal(plan.proposedTarget)})`
              : `${formatNumber(plan.tdee, 0)} − ${formatNumber(plan.deficit, 0)} di deficit = ${formatKcal(plan.target)}`}
            . 1 kg di grasso ≈ 7.700 kcal, quindi {formatNumber(plan.tdee - plan.target, 0)} kcal al
            giorno ≈ {formatNumber(plan.weeklyKg, 2)} kg a settimana.
          </li>
          <li>
            <b className="text-text">Limiti</b>: mai sotto il metabolismo basale e mai oltre l'1%
            del peso a settimana ({formatNumber(p.weightKg * MAX_WEEKLY_LOSS_RATIO, 1)} kg = deficit
            massimo {formatKcal(Math.round(p.weightKg * 11))}).
          </li>
          <li>
            <b className="text-text">Macro</b>: proteine {formatNumber(PROTEIN_G_PER_KG, 1)} g ×{' '}
            {formatNumber(plan.proteinRefKg, 1)} kg
            {plan.proteinRefKg !== p.weightKg ? ' (peso obiettivo)' : ''} = {plan.protein} g; grassi{' '}
            {Math.round(FAT_SHARE * 100)}% delle kcal = {plan.fat} g; il resto carboidrati ={' '}
            {plan.carbs} g.
          </li>
          <li>
            Il peso è{' '}
            {weight ? `l'ultima pesata (${formatDate(weight.day)})` : 'quello del profilo'}: quando
            lo aggiorni il target si ricalcola da solo.
          </li>
        </ol>
      </details>
    </Card>
  )
}
