import { tokenVar } from '@/theme/tokens'

/** Props comuni per assi discreti (grid/assi recessivi, testo nei colori del testo). */
export const axisProps = {
  axisLine: false,
  tickLine: false,
  tick: { fill: tokenVar('text-muted'), fontSize: 12 },
} as const

export const gridProps = {
  stroke: tokenVar('border'),
  strokeDasharray: '0',
  vertical: false,
} as const

/** Cursore discreto per i bar chart. */
export const barCursor = { fill: tokenVar('surface-muted'), radius: 8 } as const
