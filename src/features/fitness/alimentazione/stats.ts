import type { DayKey, Food, FoodBasis, FoodLog, Macros, MealSlot } from '@/db/types'
import { addDaysKey, weekStartKey } from '@/lib/dates'

export const MEALS: MealSlot[] = ['colazione', 'pranzo', 'cena', 'spuntini']

export const MEAL_LABEL: Record<MealSlot, string> = {
  colazione: 'Colazione',
  pranzo: 'Pranzo',
  cena: 'Cena',
  spuntini: 'Spuntini',
}

/** Pasto proposto in base all'ora (per il "+" rapido). */
export function mealForHour(hour: number): MealSlot {
  if (hour >= 4 && hour < 11) return 'colazione'
  if (hour >= 11 && hour < 16) return 'pranzo'
  if (hour >= 18 && hour < 23) return 'cena'
  return 'spuntini'
}

/** Nome confrontabile: minuscolo, senza accenti e spazi doppi ("Yogurt  Greco" = "yogurt greco"). */
export const foodKey = (name: string) =>
  name.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ').trim()

export const unitFor = (basis: FoodBasis): FoodLog['unit'] => (basis === '100g' ? 'g' : 'portion')

/** Arrotonda a un decimale senza gli errori di virgola mobile (6,1 × 1,5 = 9,15 → 9,2). */
const round1 = (n: number) => Math.round(Number((n * 10).toPrecision(12))) / 10
const scaleOpt = (v: number | null, f: number) => (v == null ? null : round1(v * f))

/** Moltiplicatore della quantità rispetto alla base (100 g oppure 1 porzione). */
export const basisFactor = (basis: FoodBasis, quantity: number) =>
  basis === '100g' ? quantity / 100 : quantity

/** Valori per la quantità mangiata, partendo da quelli per 100 g / per porzione. */
export function scaleMacros(per: Macros, basis: FoodBasis, quantity: number): Macros {
  const f = basisFactor(basis, quantity)
  return {
    kcal: Math.round(Number((per.kcal * f).toPrecision(12))),
    protein: scaleOpt(per.protein, f),
    carbs: scaleOpt(per.carbs, f),
    fat: scaleOpt(per.fat, f),
  }
}

/** Cambio di quantità di una voce del diario: i valori si ricalcolano in proporzione. */
export function rescaleLog(log: Macros & { quantity: number }, quantity: number): Macros {
  const f = log.quantity > 0 ? quantity / log.quantity : 0
  return {
    kcal: Math.round(Number((log.kcal * f).toPrecision(12))),
    protein: scaleOpt(log.protein, f),
    carbs: scaleOpt(log.carbs, f),
    fat: scaleOpt(log.fat, f),
  }
}

export interface Totals {
  kcal: number
  protein: number
  carbs: number
  fat: number
}

export function sumMacros(items: Macros[]): Totals {
  const t = { kcal: 0, protein: 0, carbs: 0, fat: 0 }
  for (const i of items) {
    t.kcal += i.kcal
    t.protein += i.protein ?? 0
    t.carbs += i.carbs ?? 0
    t.fat += i.fat ?? 0
  }
  return {
    kcal: Math.round(t.kcal),
    protein: round1(t.protein),
    carbs: round1(t.carbs),
    fat: round1(t.fat),
  }
}

const byCreated = (a: FoodLog, b: FoodLog) => a.createdAt.localeCompare(b.createdAt)

/** Voci del giorno divise per pasto, in ordine di inserimento. */
export function groupByMeal(logs: FoodLog[]): Record<MealSlot, FoodLog[]> {
  const out: Record<MealSlot, FoodLog[]> = { colazione: [], pranzo: [], cena: [], spuntini: [] }
  for (const l of [...logs].sort(byCreated)) out[l.meal].push(l)
  return out
}

/** kcal per giorno (somma delle voci); i giorni senza voci hanno `logged: false`. */
export function dailyKcal(logs: FoodLog[], from: DayKey, to: DayKey) {
  const map = new Map<DayKey, number>()
  for (const l of logs)
    if (l.day >= from && l.day <= to) map.set(l.day, (map.get(l.day) ?? 0) + l.kcal)
  const out: Array<{ day: DayKey; kcal: number; logged: boolean }> = []
  for (let d = from; d <= to; d = addDaysKey(d, 1))
    out.push({ day: d, kcal: Math.round(map.get(d) ?? 0), logged: map.has(d) })
  return out
}

export interface WeekNutrition {
  from: DayKey
  to: DayKey
  /** Giorni conclusi (prima di oggi) della settimana con almeno una voce. */
  loggedDays: number
  inTarget: number
  avgKcal: number | null
  /** Σ (TDEE − kcal mangiate) sui giorni conclusi registrati. */
  deficit: number | null
  estKg: number | null
}

/**
 * Settimana lun–dom che contiene `day`. Contano solo i giorni già conclusi (prima di oggi)
 * con almeno una voce: oggi è ancora in corso e i giorni vuoti non si sa com'erano.
 */
export function weekNutrition(
  logs: FoodLog[],
  day: DayKey,
  today: DayKey,
  target: number | null,
  tdee: number | null,
): WeekNutrition {
  const from = weekStartKey(day)
  const to = addDaysKey(from, 6)
  const days = dailyKcal(logs, from, to).filter((d) => d.logged && d.day < today)
  const total = days.reduce((s, d) => s + d.kcal, 0)
  const deficit = tdee != null && days.length ? days.reduce((s, d) => s + (tdee - d.kcal), 0) : null
  return {
    from,
    to,
    loggedDays: days.length,
    inTarget: target ? days.filter((d) => d.kcal <= target).length : 0,
    avgKcal: days.length ? Math.round(total / days.length) : null,
    deficit,
    estKg: deficit == null ? null : Math.round((deficit / 7700) * 100) / 100,
  }
}

/** Giorni conclusi con voci e kcal ≤ target nel periodo (fonte per gli obiettivi fitness). */
export function daysInTarget(
  logs: FoodLog[],
  from: DayKey,
  to: DayKey,
  today: DayKey,
  target: number,
) {
  return dailyKcal(logs, from, to).filter((d) => d.logged && d.day < today && d.kcal <= target)
    .length
}

/** Alimenti salvati filtrati per testo: preferiti, poi i più usati, poi i più recenti. */
export function searchFoods(foods: Food[], query: string): Food[] {
  const q = foodKey(query)
  return foods
    .filter((f) => !q || foodKey(f.name).includes(q))
    .sort(
      (a, b) =>
        Number(b.favorite) - Number(a.favorite) ||
        // con una ricerca, prima chi inizia con il testo
        (q ? Number(foodKey(b.name).startsWith(q)) - Number(foodKey(a.name).startsWith(q)) : 0) ||
        b.useCount - a.useCount ||
        (b.lastUsedAt ?? '').localeCompare(a.lastUsedAt ?? '') ||
        a.name.localeCompare(b.name, 'it'),
    )
}

/** Quantità proposta per un alimento salvato: l'ultima usata, altrimenti 100 g / 1 porzione. */
export const defaultQuantity = (f: Pick<Food, 'basis'> & { lastQuantity?: number | null }) =>
  f.lastQuantity && f.lastQuantity > 0 ? f.lastQuantity : f.basis === '100g' ? 100 : 1
