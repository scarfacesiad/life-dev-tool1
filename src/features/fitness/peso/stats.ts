import { addMonths, endOfMonth, format, startOfMonth } from 'date-fns'
import { it } from 'date-fns/locale'
import type { DayKey, WeightEntry } from '@/db/types'
import { addDaysKey, diffDays, formatDayShort, parseDay, toDayKey, weekStartKey } from '@/lib/dates'
import { formatNumber } from '@/lib/numbers'

/** Due decimali (le bilance arrivano al massimo a 0,05 kg). */
export const round2 = (n: number) => Math.round(n * 100) / 100

export const formatKg = (kg: number, digits = 1) => `${formatNumber(kg, digits)} kg`

/** "−0,4 kg" / "+0,3 kg" / "±0 kg". */
export function formatKgDiff(diff: number, digits = 1) {
  const r = Number(diff.toFixed(digits))
  if (r === 0) return `±0 kg`
  return `${r > 0 ? '+' : '−'}${formatNumber(Math.abs(r), digits)} kg`
}

// ---------- Pesate per giorno ----------

export interface DailyWeight {
  day: DayKey
  kg: number
  /** La pesata che conta per quel giorno (l'ultima). */
  entry: WeightEntry
}

/** Una pesata per giorno: vale l'ultima del giorno (decisione 29). Dal giorno più vecchio. */
export function dailyWeights(entries: WeightEntry[]): DailyWeight[] {
  const map = new Map<DayKey, WeightEntry>()
  for (const e of entries) {
    const cur = map.get(e.day)
    if (!cur || e.at > cur.at) map.set(e.day, e)
  }
  return [...map.values()]
    .sort((a, b) => a.day.localeCompare(b.day))
    .map((e) => ({ day: e.day, kg: e.kg, entry: e }))
}

/** Le pesate "superate" da una successiva nello stesso giorno (non contano). */
export function supersededIds(entries: WeightEntry[]): Set<string> {
  const keep = new Set(dailyWeights(entries).map((d) => d.entry.id))
  return new Set(entries.filter((e) => !keep.has(e.id)).map((e) => e.id))
}

/** Media mobile: per ogni giorno con una pesata, media delle pesate negli ultimi `days` giorni. */
export function movingAverage(daily: DailyWeight[], days = 7): Array<{ day: DayKey; kg: number }> {
  const out: Array<{ day: DayKey; kg: number }> = []
  let start = 0
  let sum = 0
  for (let i = 0; i < daily.length; i++) {
    sum += daily[i].kg
    const from = addDaysKey(daily[i].day, -(days - 1))
    while (daily[start].day < from) sum -= daily[start++].kg
    out.push({ day: daily[i].day, kg: round2(sum / (i - start + 1)) })
  }
  return out
}

// ---------- Asse del tempo ----------

/** Giorno → numero (giorni dal 1970, in UTC: niente sorprese con l'ora legale). */
export function dayNum(day: DayKey) {
  const [y, m, d] = day.split('-').map(Number)
  return Math.round(Date.UTC(y, m - 1, d) / 86_400_000)
}

export function numDay(n: number): DayKey {
  return new Date(n * 86_400_000).toISOString().slice(0, 10)
}

// ---------- Zoom e finestra ----------

export type WeightZoom = 'day' | 'week' | 'month' | 'all'
export type Grouping = 'day' | 'week' | 'month'

/** Ampiezze possibili per zoom (giorni, settimane, mesi). */
export const SPANS: Record<Grouping, number[]> = {
  day: [7, 14, 30, 60, 90],
  week: [13, 26, 52],
  month: [12, 24, 36],
}

export const DEFAULT_SPAN: Record<Grouping, number> = { day: 30, week: 13, month: 12 }

export interface ZoomStep {
  zoom: WeightZoom
  span: number
}

/** Scala della rotella: dal più vicino al più lontano, in ordine di giorni mostrati. */
export const ZOOM_LADDER: ZoomStep[] = [
  ...SPANS.day.map((span) => ({ zoom: 'day' as const, span })),
  ...SPANS.week.map((span) => ({ zoom: 'week' as const, span })),
  ...SPANS.month.map((span) => ({ zoom: 'month' as const, span })),
  { zoom: 'all', span: 0 },
]

/** Un passo di rotella: +1 allontana, −1 avvicina. */
export function stepZoom(cur: ZoomStep, dir: 1 | -1): ZoomStep {
  const i = ZOOM_LADDER.findIndex((s) => s.zoom === cur.zoom && s.span === cur.span)
  const idx = i === -1 ? ZOOM_LADDER.findIndex((s) => s.zoom === cur.zoom) : i
  return ZOOM_LADDER[Math.min(ZOOM_LADDER.length - 1, Math.max(0, idx + dir))]
}

export interface WeightWindow {
  zoom: WeightZoom
  span: number
  from: DayKey
  to: DayKey
  grouping: Grouping
}

const monthStart = (day: DayKey) => toDayKey(startOfMonth(parseDay(day)))
const monthEnd = (day: DayKey) => toDayKey(endOfMonth(parseDay(day)))
const addMonthsDay = (day: DayKey, n: number) => toDayKey(addMonths(parseDay(day), n))

/** "Tutto": aggregazione scelta in base a quanto è lungo lo storico. */
export function groupingForRange(days: number): Grouping {
  if (days <= 120) return 'day'
  if (days <= 730) return 'week'
  return 'month'
}

/**
 * Finestra del grafico che finisce in `end`.
 * Giorni: gli ultimi `span` giorni; Settimane: `span` settimane lun–dom; Mesi: `span` mesi interi;
 * Tutto: dalla prima pesata a oggi.
 */
export function windowOf(
  zoom: WeightZoom,
  span: number,
  end: DayKey,
  daily: DailyWeight[],
  today: DayKey,
): WeightWindow {
  if (zoom === 'all') {
    const first = daily[0]?.day ?? today
    const last =
      daily.length && daily[daily.length - 1].day > today ? daily[daily.length - 1].day : today
    const from = first < last ? first : addDaysKey(last, -6)
    return { zoom, span, from, to: last, grouping: groupingForRange(diffDays(last, from) + 1) }
  }
  if (zoom === 'day')
    return { zoom, span, from: addDaysKey(end, -(span - 1)), to: end, grouping: 'day' }
  if (zoom === 'week') {
    const ws = weekStartKey(end)
    return {
      zoom,
      span,
      from: addDaysKey(ws, -7 * (span - 1)),
      to: addDaysKey(ws, 6),
      grouping: 'week',
    }
  }
  return {
    zoom,
    span,
    from: addMonthsDay(monthStart(end), -(span - 1)),
    to: monthEnd(end),
    grouping: 'month',
  }
}

/** Nuova "fine" della finestra spostata di `n` ampiezze (frecce ‹ ›). */
export function shiftEnd(w: WeightWindow, n: number): DayKey {
  if (w.zoom === 'day') return addDaysKey(w.to, n * w.span)
  if (w.zoom === 'week') return addDaysKey(w.to, 7 * n * w.span)
  if (w.zoom === 'month') return monthEnd(addMonthsDay(monthStart(w.to), n * w.span))
  return w.to
}

export function windowTitle(w: WeightWindow) {
  const y = (d: DayKey) => d.slice(0, 4)
  if (w.grouping === 'month' || w.zoom === 'all') {
    const a = format(parseDay(w.from), 'MMM yyyy', { locale: it })
    const b = format(parseDay(w.to), 'MMM yyyy', { locale: it })
    return a === b ? a : `${a} – ${b}`
  }
  return y(w.from) === y(w.to)
    ? `${formatDayShort(w.from)} – ${formatDayShort(w.to)} ${y(w.to)}`
    : `${formatDayShort(w.from)} ${y(w.from)} – ${formatDayShort(w.to)} ${y(w.to)}`
}

// ---------- Punti del grafico ----------

export interface WeightPoint {
  /** Chiave del gruppo: giorno, lunedì della settimana o primo del mese. */
  key: DayKey
  from: DayKey
  to: DayKey
  /** Posizione sull'asse X (giorni dal 1970). */
  x: number
  /** Peso (in Settimane e Mesi la media delle pesate del periodo). */
  kg: number
  count: number
  /** Differenza dal punto precedente (anche se fuori dalla finestra); null per il primo. */
  diff: number | null
}

/** Punti su tutto lo storico, raggruppati per giorno / settimana / mese (media del periodo). */
export function groupWeights(daily: DailyWeight[], grouping: Grouping): WeightPoint[] {
  const groups = new Map<DayKey, DailyWeight[]>()
  for (const d of daily) {
    const key =
      grouping === 'day' ? d.day : grouping === 'week' ? weekStartKey(d.day) : monthStart(d.day)
    const list = groups.get(key) ?? []
    list.push(d)
    groups.set(key, list)
  }
  const out: WeightPoint[] = []
  for (const [key, list] of [...groups.entries()].sort(([a], [b]) => a.localeCompare(b))) {
    const to = grouping === 'day' ? key : grouping === 'week' ? addDaysKey(key, 6) : monthEnd(key)
    const kg = round2(list.reduce((s, d) => s + d.kg, 0) / list.length)
    const x = grouping === 'day' ? dayNum(key) : (dayNum(key) + dayNum(to)) / 2
    const prev = out[out.length - 1]
    out.push({
      key,
      from: key,
      to,
      x,
      kg,
      count: list.length,
      diff: prev ? round2(kg - prev.kg) : null,
    })
  }
  return out
}

/** Punti nella finestra, più il vicino prima e dopo (la linea entra ed esce dai bordi). */
export function pointsInWindow<T extends { from: DayKey; to: DayKey }>(
  points: T[],
  w: Pick<WeightWindow, 'from' | 'to'>,
): { visible: T[]; withEdges: T[] } {
  const first = points.findIndex((p) => p.to >= w.from)
  if (first === -1) return { visible: [], withEdges: points.slice(-1) }
  let last = first - 1
  while (last + 1 < points.length && points[last + 1].from <= w.to) last++
  const visible = points.slice(first, last + 1)
  const withEdges = points.slice(Math.max(0, first - 1), Math.min(points.length, last + 2))
  return { visible, withEdges }
}

// ---------- Colore della linea ----------

export type Direction = 'down' | 'up' | 'flat'

export const direction = (a: number, b: number): Direction =>
  Math.abs(b - a) < 0.005 ? 'flat' : b < a ? 'down' : 'up'

export interface GradientStop {
  offset: number
  dir: Direction
}

/**
 * Stop di un gradiente orizzontale (objectBoundingBox) che colora ogni tratto: verde dove il
 * peso scende, rosso dove sale (decisione 30). Due stop per tratto → cambi netti sui punti.
 * Restituisce null se la linea è piatta o ha meno di due punti: in quel caso il riquadro
 * della linea è alto 0 e un gradiente objectBoundingBox non verrebbe disegnato.
 */
export function segmentStops(points: Array<{ x: number; kg: number }>): GradientStop[] | null {
  if (points.length < 2) return null
  const minX = points[0].x
  const width = points[points.length - 1].x - minX
  if (width <= 0) return null
  if (points.every((p) => Math.abs(p.kg - points[0].kg) < 0.005)) return null
  const stops: GradientStop[] = []
  for (let i = 0; i < points.length - 1; i++) {
    const dir = direction(points[i].kg, points[i + 1].kg)
    stops.push({ offset: (points[i].x - minX) / width, dir })
    stops.push({ offset: (points[i + 1].x - minX) / width, dir })
  }
  return stops
}

// ---------- Trend e statistiche ----------

export interface Trend {
  /** kg al giorno (negativo = in calo). */
  slope: number
  /** Valore della retta a `today`. */
  atToday: number
  points: number
}

/**
 * Retta di regressione sulle pesate degli ultimi `days` giorni fino a oggi.
 * Servono almeno 3 pesate distribuite su almeno 7 giorni.
 */
export function weightTrend(daily: DailyWeight[], today: DayKey, days = 28): Trend | null {
  const from = addDaysKey(today, -(days - 1))
  const pts = daily.filter((d) => d.day >= from && d.day <= today)
  if (pts.length < 3 || diffDays(pts[pts.length - 1].day, pts[0].day) < 6) return null
  const xs = pts.map((p) => dayNum(p.day))
  const mx = xs.reduce((s, x) => s + x, 0) / xs.length
  const my = pts.reduce((s, p) => s + p.kg, 0) / pts.length
  let num = 0
  let den = 0
  pts.forEach((p, i) => {
    num += (xs[i] - mx) * (p.kg - my)
    den += (xs[i] - mx) ** 2
  })
  const slope = den ? num / den : 0
  return { slope, atToday: my + slope * (dayNum(today) - mx), points: pts.length }
}

export type Arrival =
  | { kind: 'noGoal' }
  | { kind: 'reached' }
  | { kind: 'needData' }
  | { kind: 'away'; weeklyKg: number }
  | { kind: 'far'; weeklyKg: number }
  | { kind: 'date'; day: DayKey; weeklyKg: number; days: number }

/** Data stimata di arrivo al peso obiettivo, in base al trend delle ultime 4 settimane. */
export function estimateArrival(
  daily: DailyWeight[],
  goalKg: number | null,
  today: DayKey,
  startKg?: number,
): Arrival {
  if (goalKg == null) return { kind: 'noGoal' }
  const latest = daily[daily.length - 1]
  if (!latest) return { kind: 'needData' }
  const start = startKg ?? daily[0].kg
  // obiettivo in discesa (o in salita, se si parte sotto)
  const losing = goalKg <= start
  if (losing ? latest.kg <= goalKg : latest.kg >= goalKg) return { kind: 'reached' }
  const trend = weightTrend(daily, today)
  if (!trend) return { kind: 'needData' }
  const weeklyKg = round2(trend.slope * 7)
  const need = goalKg - latest.kg
  // meno di 50 g a settimana nella direzione giusta: di fatto fermo
  if (trend.slope * need <= 0 || Math.abs(trend.slope) * 7 < 0.05) return { kind: 'away', weeklyKg }
  const days = Math.ceil(need / trend.slope - 1e-9)
  if (days > 365 * 5) return { kind: 'far', weeklyKg }
  return { kind: 'date', day: addDaysKey(today, days), weeklyKg, days }
}

export interface WindowStats {
  /** Variazione tra la prima e l'ultima pesata del periodo. */
  change: number | null
  /** Variazione media a settimana nel periodo. */
  weeklyChange: number | null
  first: DailyWeight | null
  last: DailyWeight | null
  count: number
}

export function windowStats(
  daily: DailyWeight[],
  w: Pick<WeightWindow, 'from' | 'to'>,
): WindowStats {
  const list = daily.filter((d) => d.day >= w.from && d.day <= w.to)
  const first = list[0] ?? null
  const last = list[list.length - 1] ?? null
  if (!first || !last || first === last)
    return { change: null, weeklyChange: null, first, last, count: list.length }
  const change = round2(last.kg - first.kg)
  const days = diffDays(last.day, first.day)
  return { change, weeklyChange: round2((change / days) * 7), first, last, count: list.length }
}

/** Tick dell'asse X: inizio dei giorni / settimane / mesi, al massimo ~7. */
export function axisTicks(w: WeightWindow): number[] {
  const from = dayNum(w.from)
  const to = dayNum(w.to)
  const ticks: number[] = []
  if (w.grouping === 'month') {
    const months = Math.round((to - from) / 30.44)
    const every = Math.max(1, Math.ceil(months / 6))
    for (let d = monthStart(w.from), i = 0; d <= w.to; d = addMonthsDay(d, 1), i++)
      if (i % every === 0) ticks.push(dayNum(d))
    return ticks
  }
  const unit = w.grouping === 'week' ? 7 : 1
  const total = Math.floor((to - from) / unit) + 1
  const every = Math.max(1, Math.ceil(total / 6))
  const start = w.grouping === 'week' ? dayNum(weekStartKey(w.from)) : from
  for (let x = start, i = 0; x <= to; x += unit, i++)
    if (i % every === 0 && x >= from) ticks.push(x)
  return ticks
}

export function tickLabel(x: number, grouping: Grouping) {
  const d = parseDay(numDay(x))
  if (grouping === 'month') {
    const label = format(d, 'MMM', { locale: it })
    return d.getMonth() === 0 ? `${label} ${format(d, 'yy')}` : label
  }
  return format(d, 'd MMM', { locale: it })
}
