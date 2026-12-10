import { db } from '@/db/db'
import { useLive, useLiveMaybe } from '@/db/hooks'
import { nowIso } from '@/db/ids'
import { repos } from '@/db/repo'
import { setSetting, useSetting, type SettingsMap } from '@/db/settings'
import type {
  DayKey,
  Food,
  FoodBasis,
  FoodLog,
  ID,
  Macros,
  MealSlot,
  MealTemplate,
} from '@/db/types'
import { logicalDay } from '@/lib/dates'
import { computePlan, type NutritionProfile } from './calc'
import { foodKey, rescaleLog, scaleMacros, unitFor } from './stats'

export type Undo = () => Promise<void>

// ---------- Letture ----------

export function useDayLogs(day: DayKey) {
  return useLiveMaybe(() => db.foodLogs.where('day').equals(day).toArray(), [day])
}

export function useLogsRange(from: DayKey, to: DayKey) {
  return useLive(
    () => db.foodLogs.where('day').between(from, to, true, true).toArray(),
    [from, to],
    [],
  )
}

export function useFoods() {
  return useLive(() => db.foods.toArray(), [], [] as Food[])
}

export function useMealTemplates() {
  return useLive(() => db.mealTemplates.toArray(), [], [] as MealTemplate[])
}

/** Ultima pesata (vale l'ultima del giorno più recente, decisione 29). */
export async function latestWeight() {
  return (await db.weights.orderBy('at').last()) ?? null
}

export function useLatestWeight() {
  return useLiveMaybe(latestWeight, [])
}

export const profileFrom = (
  s: SettingsMap['nutrition'],
  weightKg: number | null,
): NutritionProfile => ({ ...s, weightKg })

/** Profilo + piano calcolato; il peso è l'ultima pesata, così il target segue il peso. */
export function useNutritionPlan(today: DayKey) {
  const settings = useSetting('nutrition')
  const weight = useLatestWeight()
  const profile = profileFrom(settings, weight?.kg ?? null)
  return {
    settings,
    weight,
    profile,
    plan: computePlan(profile, today),
    loading: weight === undefined,
  }
}

// ---------- Profilo ----------

export async function saveProfile(
  patch: Partial<SettingsMap['nutrition']>,
  weightKg: number | null,
) {
  await setSetting('nutrition', patch)
  if (weightKg == null) return
  const last = await latestWeight()
  if (last && Math.abs(last.kg - weightKg) < 0.05) return
  const at = nowIso()
  await repos.weights.add({ day: logicalDay(new Date(at)), at, kg: weightKg })
}

// ---------- Diario ----------

async function touchFood(id: ID, quantity: number) {
  const f = await db.foods.get(id)
  if (!f) return
  await repos.foods.update(id, {
    useCount: f.useCount + 1,
    lastUsedAt: nowIso(),
    lastQuantity: quantity,
  })
}

/** Aggiunge un alimento salvato al diario (un tap). */
export async function logFood(food: Food, day: DayKey, meal: MealSlot, quantity: number) {
  const log = await repos.foodLogs.add({
    day,
    meal,
    foodId: food.id,
    name: food.name,
    quantity,
    unit: unitFor(food.basis),
    ...scaleMacros(food, food.basis, quantity),
  })
  await touchFood(food.id, quantity)
  return log
}

export interface FoodInput {
  name: string
  basis: FoodBasis
  portionLabel: string
  /** Valori per 100 g o per porzione. */
  per: Macros
}

/**
 * Salva (o aggiorna, se c'è già un alimento con lo stesso nome) l'alimento e lo registra nel
 * diario: "tutto quello che inserisco viene memorizzato".
 */
export async function saveFoodAndLog(
  input: FoodInput,
  day: DayKey,
  meal: MealSlot,
  quantity: number,
) {
  const food = await upsertFood(input)
  return logFood(food, day, meal, quantity)
}

export async function upsertFood(input: FoodInput, existing?: Food): Promise<Food> {
  const name = input.name.trim()
  const key = foodKey(name)
  const match =
    existing ?? (await db.foods.toArray()).find((f) => foodKey(f.name) === key) ?? undefined
  const data = {
    name,
    basis: input.basis,
    portionLabel: input.portionLabel.trim(),
    ...input.per,
  }
  if (match) {
    await repos.foods.update(match.id, data)
    return { ...match, ...data }
  }
  return repos.foods.add({ ...data, favorite: false, useCount: 0, lastUsedAt: null })
}

/** Cambia quantità e/o pasto di una voce: i valori si ricalcolano in proporzione. */
export async function updateLog(log: FoodLog, patch: { quantity: number; meal: MealSlot }) {
  const values = patch.quantity === log.quantity ? {} : rescaleLog(log, patch.quantity)
  await repos.foodLogs.update(log.id, { ...values, quantity: patch.quantity, meal: patch.meal })
  if (log.foodId && patch.quantity !== log.quantity)
    await repos.foods.update(log.foodId, { lastQuantity: patch.quantity })
}

async function restoreRows(logs: FoodLog[], foods: Food[] = [], templates: MealTemplate[] = []) {
  await db.transaction('rw', [db.foodLogs, db.foods, db.mealTemplates, db.tombstones], async () => {
    if (logs.length) await db.foodLogs.bulkPut(logs)
    if (foods.length) await db.foods.bulkPut(foods)
    if (templates.length) await db.mealTemplates.bulkPut(templates)
    await db.tombstones.bulkDelete([...logs, ...foods, ...templates].map((r) => r.id))
  })
}

export async function deleteLogs(logs: FoodLog[]): Promise<Undo> {
  await repos.foodLogs.remove(logs.map((l) => l.id))
  return () => restoreRows(logs)
}

/** Copia voci in un altro giorno (es. "copia i pasti di ieri"); restituisce l'annullamento. */
export async function copyLogs(logs: FoodLog[], day: DayKey, meal?: MealSlot): Promise<Undo> {
  const created = await repos.foodLogs.bulkAdd(
    logs.map((l) => ({
      day,
      meal: meal ?? l.meal,
      foodId: l.foodId,
      name: l.name,
      quantity: l.quantity,
      unit: l.unit,
      kcal: l.kcal,
      protein: l.protein,
      carbs: l.carbs,
      fat: l.fat,
    })),
  )
  return () => repos.foodLogs.remove(created.map((c) => c.id))
}

// ---------- Pasti ricorrenti ----------

export async function saveTemplate(name: string, meal: MealSlot, logs: FoodLog[]) {
  return repos.mealTemplates.add({
    name: name.trim(),
    meal,
    items: logs.map((l) => ({
      foodId: l.foodId,
      name: l.name,
      quantity: l.quantity,
      unit: l.unit,
      kcal: l.kcal,
      protein: l.protein,
      carbs: l.carbs,
      fat: l.fat,
    })),
  })
}

export async function applyTemplate(t: MealTemplate, day: DayKey, meal: MealSlot): Promise<Undo> {
  const created = await repos.foodLogs.bulkAdd(t.items.map((i) => ({ ...i, day, meal })))
  for (const i of t.items) if (i.foodId) await touchFood(i.foodId, i.quantity)
  return () => repos.foodLogs.remove(created.map((c) => c.id))
}

export async function deleteTemplate(t: MealTemplate): Promise<Undo> {
  await repos.mealTemplates.remove(t.id)
  return () => restoreRows([], [], [t])
}

// ---------- Alimenti salvati ----------

export const toggleFavorite = (f: Food) => repos.foods.update(f.id, { favorite: !f.favorite })

/** Elimina l'alimento salvato; le voci del diario restano (con i loro valori). */
export async function deleteFood(f: Food): Promise<Undo> {
  await repos.foods.remove(f.id)
  return () => restoreRows([], [f])
}
