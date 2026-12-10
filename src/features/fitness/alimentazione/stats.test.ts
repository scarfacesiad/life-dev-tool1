import { describe, expect, it } from 'vitest'
import type { Food, FoodLog, MealSlot } from '@/db/types'
import {
  dailyKcal,
  daysInTarget,
  defaultQuantity,
  foodKey,
  groupByMeal,
  mealForHour,
  rescaleLog,
  scaleMacros,
  searchFoods,
  sumMacros,
  weekNutrition,
} from './stats'

let seq = 0
const stamp = () => `2026-01-01T00:00:${String(++seq).padStart(2, '0')}.000Z`

const log = (
  day: string,
  kcal: number,
  meal: MealSlot = 'pranzo',
  protein: number | null = null,
): FoodLog => {
  const t = stamp()
  return {
    id: `l${seq}`,
    createdAt: t,
    updatedAt: t,
    day,
    meal,
    foodId: null,
    name: 'x',
    quantity: 1,
    unit: 'portion',
    kcal,
    protein,
    carbs: null,
    fat: null,
  }
}

const food = (name: string, extra: Partial<Food> = {}): Food => {
  const t = stamp()
  return {
    id: `f${seq}`,
    createdAt: t,
    updatedAt: t,
    name,
    basis: '100g',
    portionLabel: '',
    favorite: false,
    useCount: 0,
    lastUsedAt: null,
    kcal: 100,
    protein: null,
    carbs: null,
    fat: null,
    ...extra,
  }
}

describe('quantità e valori', () => {
  it('per 100 g: si ricalcola sui grammi', () => {
    // yogurt greco 59 kcal / 10 g P / 3,6 g C / 0,4 g G per 100 g, 170 g
    expect(scaleMacros({ kcal: 59, protein: 10, carbs: 3.6, fat: 0.4 }, '100g', 170)).toEqual({
      kcal: 100,
      protein: 17,
      carbs: 6.1,
      fat: 0.7,
    })
  })

  it('per porzione: si moltiplica per le porzioni (anche mezze)', () => {
    expect(scaleMacros({ kcal: 250, protein: 8, carbs: null, fat: null }, 'portion', 1.5)).toEqual({
      kcal: 375,
      protein: 12,
      carbs: null,
      fat: null,
    })
  })

  it('cambiando la quantità di una voce i valori scalano in proporzione', () => {
    expect(
      rescaleLog({ kcal: 100, protein: 17, carbs: 6.1, fat: null, quantity: 170 }, 255),
    ).toEqual({ kcal: 150, protein: 25.5, carbs: 9.2, fat: null })
  })

  it('somma con macro mancanti (contano 0)', () => {
    expect(
      sumMacros([
        { kcal: 100, protein: 10, carbs: null, fat: 1 },
        { kcal: 250.4, protein: null, carbs: 30, fat: null },
      ]),
    ).toEqual({ kcal: 350, protein: 10, carbs: 30, fat: 1 })
  })

  it('quantità proposta: ultima usata, altrimenti 100 g / 1 porzione', () => {
    expect(defaultQuantity({ basis: '100g' })).toBe(100)
    expect(defaultQuantity({ basis: 'portion' })).toBe(1)
    expect(defaultQuantity({ basis: '100g', lastQuantity: 170 })).toBe(170)
  })
})

describe('diario', () => {
  it('raggruppa per pasto in ordine di inserimento', () => {
    const a = log('2026-12-10', 300, 'colazione')
    const b = log('2026-12-10', 600, 'pranzo')
    const c = log('2026-12-10', 100, 'colazione')
    const g = groupByMeal([c, b, a])
    expect(g.colazione.map((l) => l.id)).toEqual([a.id, c.id])
    expect(g.pranzo).toHaveLength(1)
    expect(g.cena).toEqual([])
  })

  it('kcal per giorno con i giorni vuoti', () => {
    const d = dailyKcal(
      [log('2026-12-08', 500), log('2026-12-08', 700), log('2026-12-10', 1800)],
      '2026-12-08',
      '2026-12-10',
    )
    expect(d).toEqual([
      { day: '2026-12-08', kcal: 1200, logged: true },
      { day: '2026-12-09', kcal: 0, logged: false },
      { day: '2026-12-10', kcal: 1800, logged: true },
    ])
  })

  it('settimana: solo giorni conclusi con voci; deficit rispetto al TDEE', () => {
    // giovedì 10/12/2026 → settimana 7–13 dicembre
    const logs = [
      log('2026-12-07', 1900), // lun, entro
      log('2026-12-08', 2300), // mar, oltre
      log('2026-12-09', 1800), // mer, entro
      log('2026-12-10', 600), // oggi: non conta
      log('2026-12-06', 1000), // settimana prima: non conta
    ]
    const w = weekNutrition(logs, '2026-12-10', '2026-12-10', 2000, 2500)
    expect(w.from).toBe('2026-12-07')
    expect(w.to).toBe('2026-12-13')
    expect(w.loggedDays).toBe(3)
    expect(w.inTarget).toBe(2)
    expect(w.avgKcal).toBe(2000)
    expect(w.deficit).toBe(600 + 200 + 700)
    expect(w.estKg).toBe(0.19) // 1500 / 7700
    expect(daysInTarget(logs, '2026-12-07', '2026-12-13', '2026-12-10', 2000)).toBe(2)
  })

  it('settimana senza dati', () => {
    const w = weekNutrition([], '2026-12-10', '2026-12-10', 2000, 2500)
    expect(w).toMatchObject({ loggedDays: 0, avgKcal: null, deficit: null, estKg: null })
  })

  it('pasto proposto in base all’ora', () => {
    expect(mealForHour(8)).toBe('colazione')
    expect(mealForHour(13)).toBe('pranzo')
    expect(mealForHour(17)).toBe('spuntini')
    expect(mealForHour(20)).toBe('cena')
    expect(mealForHour(1)).toBe('spuntini')
  })
})

describe('alimenti salvati', () => {
  it('nome normalizzato', () => {
    expect(foodKey('  Caffè   Latte ')).toBe('caffe latte')
  })

  it('ricerca: preferiti, poi chi inizia col testo, poi i più usati', () => {
    const foods = [
      food('Pane integrale', { useCount: 9 }),
      food('Panna', { useCount: 1 }),
      food('Yogurt al pane', { useCount: 20 }),
      food('Pancake', { favorite: true }),
      food('Riso', { useCount: 50 }),
    ]
    expect(searchFoods(foods, 'pan').map((f) => f.name)).toEqual([
      'Pancake',
      'Pane integrale',
      'Panna',
      'Yogurt al pane',
    ])
    expect(searchFoods(foods, '').map((f) => f.name)[0]).toBe('Pancake')
    expect(searchFoods(foods, '').map((f) => f.name)[1]).toBe('Riso')
  })
})
