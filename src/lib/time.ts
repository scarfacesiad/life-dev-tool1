/** Normalizza testo digitato in "HH:mm" 24h; null se non valido. "930"→"09:30", "21"→"21:00". */
export function normalizeTime(input: string): string | null {
  const s = input.trim()
  if (!s) return null
  let h: number
  let m: number
  if (s.includes(':') || s.includes('.')) {
    const [a, b = '0'] = s.split(/[:.]/)
    h = Number(a)
    m = Number(b.padEnd(2, '0').slice(0, 2))
  } else {
    const d = s.replace(/\D/g, '')
    if (!d) return null
    if (d.length <= 2) {
      h = Number(d)
      m = 0
    } else if (d.length === 3) {
      h = Number(d.slice(0, 1))
      m = Number(d.slice(1))
    } else {
      h = Number(d.slice(0, 2))
      m = Number(d.slice(2, 4))
    }
  }
  if (!Number.isInteger(h) || !Number.isInteger(m) || h < 0 || h > 23 || m < 0 || m > 59) return null
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`
}

/** "HH:mm" → minuti dalla mezzanotte. */
export const timeToMinutes = (t: string) => {
  const [h, m] = t.split(':').map(Number)
  return h * 60 + m
}

/** minuti dalla mezzanotte (anche >1440 o negativi) → "HH:mm". */
export const minutesToTime = (min: number) => {
  const m = ((Math.round(min) % 1440) + 1440) % 1440
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`
}
