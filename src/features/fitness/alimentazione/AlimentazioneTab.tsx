import { useState } from 'react'
import { BookMarked, ClipboardCopy, NotebookPen, UserRound } from 'lucide-react'
import { Button, Card, CardHeader, DayNavigator, useToast } from '@/components/ui'
import { setSetting } from '@/db/settings'
import type { DayKey, FoodLog, MealSlot, MealTemplate } from '@/db/types'
import { addDaysKey, weekStartKey } from '@/lib/dates'
import { useToday } from '@/lib/useToday'
import {
  applyTemplate,
  copyLogs,
  deleteLogs,
  useDayLogs,
  useLogsRange,
  useMealTemplates,
  useNutritionPlan,
} from './api'
import { AddFoodSheet, FoodsSheet, LogSheet, TemplateSheet } from './FoodSheets'
import { formatKcal } from './format'
import { HistoryCard, MealCard, PlanCard, SummaryCard, WeekCard } from './NutritionCards'
import { ProfileSheet } from './ProfileSheet'
import { groupByMeal, MEAL_LABEL, MEALS, sumMacros } from './stats'

const minKey = (a: DayKey, b: DayKey) => (a < b ? a : b)
const maxKey = (a: DayKey, b: DayKey) => (a > b ? a : b)

export function AlimentazioneTab() {
  const today = useToday()
  const toast = useToast()
  const [day, setDay] = useState(today)
  const { settings, weight, profile, plan, loading } = useNutritionPlan(today)
  const logs = useDayLogs(day)
  const yesterdayLogs = useDayLogs(addDaysKey(day, -1))
  const templates = useMealTemplates()
  const weekFrom = weekStartKey(day)
  const range = useLogsRange(
    minKey(addDaysKey(today, -29), weekFrom),
    maxKey(today, addDaysKey(weekFrom, 6)),
  )

  const [adding, setAdding] = useState<MealSlot | null>(null)
  const [openLog, setOpenLog] = useState<FoodLog | null>(null)
  const [profileOpen, setProfileOpen] = useState(false)
  const [foodsOpen, setFoodsOpen] = useState(false)
  const [templateFor, setTemplateFor] = useState<{ meal: MealSlot; logs: FoodLog[] } | null>(null)

  if (logs === undefined || yesterdayLogs === undefined || loading) return null

  const byMeal = groupByMeal(logs)
  const yesterdayByMeal = groupByMeal(yesterdayLogs)
  const totals = sumMacros(logs)

  const copy = async (from: FoodLog[], meal?: MealSlot) => {
    const undo = await copyLogs(from, day, meal)
    toast.show(
      `${meal ? `${MEAL_LABEL[meal]} di ieri copiato` : 'Pasti di ieri copiati'} (${formatKcal(sumMacros(from).kcal)})`,
      { kind: 'success', action: { label: 'Annulla', onClick: undo } },
    )
  }
  const apply = async (t: MealTemplate, meal: MealSlot) => {
    const undo = await applyTemplate(t, day, meal)
    toast.show(`Aggiunto a ${MEAL_LABEL[meal]}: ${t.name}`, {
      kind: 'success',
      action: { label: 'Annulla', onClick: undo },
    })
  }
  const clear = async (meal: MealSlot) => {
    const undo = await deleteLogs(byMeal[meal])
    toast.show(`${MEAL_LABEL[meal]} svuotato`, { action: { label: 'Annulla', onClick: undo } })
  }

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <DayNavigator day={day} today={today} onChange={setDay} />
        <div className="ml-auto flex flex-wrap gap-2">
          {logs.length === 0 && yesterdayLogs.length > 0 && (
            <Button
              variant="secondary"
              size="sm"
              icon={<ClipboardCopy className="size-4" />}
              onClick={() => copy(yesterdayLogs)}
            >
              Copia i pasti di ieri
            </Button>
          )}
          <Button
            variant="secondary"
            size="sm"
            icon={<BookMarked className="size-4" />}
            onClick={() => setFoodsOpen(true)}
          >
            Alimenti salvati
          </Button>
          <Button
            variant="secondary"
            size="sm"
            icon={<UserRound className="size-4" />}
            onClick={() => setProfileOpen(true)}
          >
            Profilo
          </Button>
        </div>
      </div>

      {/* Telefono/tablet: un'unica griglia ordinata con `order`; PC: due colonne (riepilogo a
          sinistra, diario e storico a destra), le colonne diventano flex e i figli restano in ordine. */}
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3 xl:items-start">
        <div className="contents xl:flex xl:flex-col xl:gap-4">
          <SummaryCard
            className="order-1"
            day={day}
            today={today}
            totals={totals}
            plan={plan}
            onSetup={() => setProfileOpen(true)}
          />
          <WeekCard
            className="order-4 md:order-2"
            logs={range}
            day={day}
            today={today}
            plan={plan}
            onPickDay={setDay}
          />
          <PlanCard
            className="order-5 md:col-span-2"
            profile={profile}
            plan={plan}
            weight={weight ?? null}
            onEdit={() => setProfileOpen(true)}
            onUseDate={(d) => setSetting('nutrition', { goalDate: d })}
            onUseDeficit={(k) => setSetting('nutrition', { deficitKcal: k })}
          />
        </div>
        <div className="contents xl:col-span-2 xl:flex xl:flex-col xl:gap-4">
          <Card className="order-2 md:order-3 md:col-span-2">
            <CardHeader
              title="Diario"
              subtitle={
                logs.length
                  ? `${logs.length} ${logs.length === 1 ? 'alimento' : 'alimenti'} · ${formatKcal(totals.kcal)}`
                  : 'Tocca + per aggiungere cosa hai mangiato'
              }
              icon={<NotebookPen className="size-5 text-fitness" />}
            />
            <div className="grid gap-3 sm:grid-cols-2">
              {MEALS.map((m) => (
                <MealCard
                  key={m}
                  meal={m}
                  logs={byMeal[m]}
                  yesterdayLogs={yesterdayByMeal[m]}
                  templates={templates.filter((t) => t.meal === m)}
                  onAdd={() => setAdding(m)}
                  onOpenLog={setOpenLog}
                  onCopyYesterday={() => copy(yesterdayByMeal[m], m)}
                  onSaveTemplate={() => setTemplateFor({ meal: m, logs: byMeal[m] })}
                  onApplyTemplate={(t) => apply(t, m)}
                  onClear={() => clear(m)}
                />
              ))}
            </div>
          </Card>
          <HistoryCard
            className="order-3 md:order-4 md:col-span-2"
            logs={range}
            today={today}
            target={plan?.target ?? null}
            onPickDay={setDay}
          />
        </div>
      </div>

      <AddFoodSheet
        open={adding !== null}
        day={day}
        meal={adding ?? 'pranzo'}
        onClose={() => setAdding(null)}
      />
      <LogSheet log={openLog} onClose={() => setOpenLog(null)} />
      <FoodsSheet open={foodsOpen} onClose={() => setFoodsOpen(false)} />
      <TemplateSheet target={templateFor} onClose={() => setTemplateFor(null)} />
      <ProfileSheet
        open={profileOpen}
        onClose={() => setProfileOpen(false)}
        settings={settings}
        weightKg={weight?.kg ?? null}
      />
    </>
  )
}
