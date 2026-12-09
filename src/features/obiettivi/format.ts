import type { Goal } from '@/db/types'
import { formatNumber } from '@/lib/numbers'

const withUnit = (n: number, unit: string) => `${formatNumber(n, 2)}${unit ? ` ${unit}` : ''}`

/** "750 / 1.500 €" per i numerici, altrimenti la percentuale. */
export function progressText(g: Goal, p: number): string {
  if (g.progressType === 'numeric' && g.targetValue != null)
    return `${formatNumber(g.currentValue ?? g.startValue ?? 0, 2)} / ${withUnit(g.targetValue, g.unit)}`
  return `${Math.round(p * 100)}%`
}

export { withUnit }
