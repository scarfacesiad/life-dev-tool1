const nf = (digits: number) =>
  new Intl.NumberFormat('it-IT', {
    maximumFractionDigits: digits,
    minimumFractionDigits: 0,
    useGrouping: 'always',
  })

/** Numero in formato italiano (virgola decimale). */
export const formatNumber = (n: number, digits = 1) => nf(digits).format(n)

/** "5,3" / "5.3" → 5.3; null se non valido. */
export function parseDecimal(input: string): number | null {
  const s = input.trim().replace(',', '.')
  if (!s) return null
  const n = Number(s)
  return Number.isFinite(n) ? n : null
}

/** Variazione percentuale; null se il precedente è 0. */
export function percentChange(current: number, previous: number): number | null {
  if (!previous) return null
  return ((current - previous) / previous) * 100
}
