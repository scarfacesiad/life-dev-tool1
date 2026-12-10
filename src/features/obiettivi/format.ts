import type { Goal } from '@/db/types'
import { formatNumber } from '@/lib/numbers'
import { isCap } from './linked'

const withUnit = (n: number, unit: string) => `${formatNumber(n, 2)}${unit ? ` ${unit}` : ''}`

/** "750 / 1.500 €" per i numerici e i collegati, altrimenti la percentuale. */
export function progressText(g: Goal, p: number): string {
  if (g.progressType === 'linked' && g.targetValue != null && (isCap(g) || g.unit === '€'))
    return `${formatNumber(Math.round(g.currentValue ?? 0), 0)} / ${withUnit(g.targetValue, g.unit)}`
  if (g.progressType !== 'checklist' && g.targetValue != null)
    return `${formatNumber(g.currentValue ?? g.startValue ?? 0, 2)} / ${withUnit(g.targetValue, g.unit)}`
  return `${Math.round(p * 100)}%`
}

export { withUnit }
