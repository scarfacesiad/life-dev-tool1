const nf = (digits: number) =>
  new Intl.NumberFormat('it-IT', {
    maximumFractionDigits: digits,
    minimumFractionDigits: 0,
    useGrouping: 'always',
  })

/** Numero in formato italiano (virgola decimale). */
export const formatNumber = (n: number, digits = 1) => nf(digits).format(n)

/**
 * "5,3" / "5.3" → 5.3; "1.500" / "1.500,5" → 1500 / 1500.5 (punto delle migliaia, come lo
 * scrive `formatNumber`); null se non valido.
 */
export function parseDecimal(input: string): number | null {
  let s = input.trim().replace(/\s/g, '')
  if (!s) return null
  if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.')
  else if (/^-?\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '')
  const n = Number(s)
  return Number.isFinite(n) ? n : null
}

/** Variazione percentuale; null se il precedente è 0. */
export function percentChange(current: number, previous: number): number | null {
  if (!previous) return null
  return ((current - previous) / previous) * 100
}
