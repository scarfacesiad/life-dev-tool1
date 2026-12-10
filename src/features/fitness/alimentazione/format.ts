import type { FoodBasis, FoodLog } from '@/db/types'
import { formatNumber } from '@/lib/numbers'
import type { KcalTone } from './calc'

export const formatKcal = (n: number) => `${formatNumber(Math.round(n), 0)} kcal`

export const formatGrams = (n: number) => `${formatNumber(n, n >= 10 ? 0 : 1)} g`

/** "170 g", "1 porzione", "1,5 porzioni", "1 vasetto" (se la porzione ha un nome). */
export function formatQuantity(quantity: number, unit: FoodLog['unit'], portionLabel = '') {
  if (unit === 'g') return `${formatNumber(quantity, 0)} g`
  if (portionLabel && quantity === 1) return portionLabel
  const n = formatNumber(quantity, 2)
  if (portionLabel) return `${n} × ${portionLabel}`
  return quantity === 1 ? '1 porzione' : `${n} porzioni`
}

export const basisLabel = (basis: FoodBasis, portionLabel = '') =>
  basis === '100g' ? '100 g' : portionLabel || 'porzione'

export const TONE_TOKEN: Record<KcalTone, 'success' | 'warning' | 'danger'> = {
  ok: 'success',
  warn: 'warning',
  over: 'danger',
}

export type MacroKey = 'protein' | 'carbs' | 'fat'

export const MACROS: Array<{ key: MacroKey; label: string; short: string; color: string }> = [
  { key: 'protein', label: 'Proteine', short: 'P', color: 'var(--ul-series-4)' },
  { key: 'carbs', label: 'Carboidrati', short: 'C', color: 'var(--ul-series-2)' },
  { key: 'fat', label: 'Grassi', short: 'G', color: 'var(--ul-series-1)' },
]

/** Opzioni di deficit nel profilo. */
export const DEFICIT_OPTIONS = [
  { value: 0, label: 'Mantenimento' },
  { value: 250, label: 'Leggero' },
  { value: 450, label: 'Moderato' },
  { value: 650, label: 'Deciso' },
] as const
