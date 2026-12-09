// useGrouping 'always': "1.500 €" anche con 4 cifre (il default it-IT scriverebbe "1500 €").
const eur = new Intl.NumberFormat('it-IT', {
  style: 'currency',
  currency: 'EUR',
  useGrouping: 'always',
})
const eurShort = new Intl.NumberFormat('it-IT', {
  style: 'currency',
  currency: 'EUR',
  maximumFractionDigits: 0,
  useGrouping: 'always',
})

/** Centesimi → "1.234,50 €" */
export const formatEuro = (cents: number) => eur.format(cents / 100)
/** Centesimi → "1.235 €" */
export const formatEuroShort = (cents: number) => eurShort.format(Math.round(cents / 100))

/** "12,50" / "12.50" / "1.234,5" → centesimi; null se non valido. */
export function parseEuro(input: string): number | null {
  let s = input.trim().replace(/€|\s/g, '')
  if (!s) return null
  if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.')
  else if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '')
  const n = Number(s)
  if (!Number.isFinite(n) || n < 0) return null
  return Math.round(n * 100)
}

/** Normalizza una descrizione per raggruppare: minuscole, spazi singoli. */
export const normalizeDescription = (s: string) => s.trim().toLowerCase().replace(/\s+/g, ' ')
