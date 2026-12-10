import { useEffect, useMemo, useRef, useState } from 'react'
import { addMinutes } from 'date-fns'
import { Check } from 'lucide-react'
import type { CalendarCategory, DayKey, ID } from '@/db/types'
import { cn } from '@/lib/cn'
import { formatTime, parseDay, WEEKDAY_SHORT, weekdayOf } from '@/lib/dates'
import { eventColor, NOW_LINE_COLOR } from './colors'
import {
  allDayFor,
  type Anchor,
  daySegments,
  ghostOccurrence,
  HOUR_PX,
  type Occurrence,
  type Segment,
  SNAP_MIN,
  snapMinutes,
  textOn,
  TODO_DRAG_TYPE,
} from './layout'

const HOURS = Array.from({ length: 24 }, (_, h) => h)
const pxOf = (min: number) => (min / 60) * HOUR_PX
/** Pressione prolungata su touch prima di creare/spostare. */
const LONG_PRESS_MS = 450
const round15 = (min: number) => Math.round(min / SNAP_MIN) * SNAP_MIN

interface Props {
  days: DayKey[]
  today: DayKey
  now: Date
  occurrences: Occurrence[]
  categories: Map<ID, CalendarCategory>
  /** Anteprime gestite dalla pagina (es. evento nuovo con il popover aperto). */
  ghosts?: Occurrence[]
  /** Eventi di to-do già completate (titolo barrato). */
  doneEventIds?: Set<ID>
  /** Titolo della to-do trascinata dalla sidebar (anteprima del blocco). */
  dragTodoTitle?: string | null
  onOpenDay: (d: DayKey) => void
  /** Clic o trascinamento su uno spazio vuoto (minuti, fine esclusa). */
  onCreate: (d: DayKey, startMin: number, endMin: number, at: Anchor) => void
  onOpen: (o: Occurrence) => void
  /** Spostamento/ridimensionamento. `false` = annullato (l'evento torna dov'era). */
  onChange: (o: Occurrence, start: Date, end: Date) => Promise<boolean>
  onDropTodo?: (todoId: ID, start: Date) => void
}

type Kind = 'create' | 'move' | 'resize'
interface Point {
  idx: number
  min: number
}
interface Session {
  pointerId: number
  kind: Kind
  occ?: Occurrence
  x0: number
  y0: number
  p0: Point
  touch: boolean
  active: boolean
  timer: number
  cleanup: () => void
}
type Live =
  | { kind: 'create'; day: DayKey; start: number; end: number; moved: boolean }
  | { kind: 'move' | 'resize'; occ: Occurrence; start: Date; end: Date }

/** Griglia oraria 00–24 (viste Giorno, 3 giorni, Settimana) in stile Google Calendar. */
export function TimeGridView({
  days,
  today,
  now,
  occurrences,
  categories,
  ghosts = [],
  doneEventIds,
  dragTodoTitle,
  onOpenDay,
  onCreate,
  onOpen,
  onChange,
  onDropTodo,
}: Props) {
  const scroller = useRef<HTMLDivElement>(null)
  const grid = useRef<HTMLDivElement>(null)
  const session = useRef<Session | null>(null)
  const [live, setLive] = useState<Live | null>(null)
  const [pending, setPending] = useState<{ key: string; start: Date; end: Date } | null>(null)
  const [drop, setDrop] = useState<{ idx: number; min: number } | null>(null)
  const nowMin = now.getHours() * 60 + now.getMinutes()
  const showsToday = days.includes(today)
  const firstDay = days[0]

  // scroll automatico: un'ora e mezza prima di adesso (se oggi è visibile) o alle 07:00
  useEffect(() => {
    const el = scroller.current
    if (!el) return
    const target = showsToday ? nowMin - 90 : 7 * 60
    el.scrollTop = Math.max(0, pxOf(target))
    // solo quando cambia il periodo mostrato, non a ogni minuto
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [firstDay, days.length])

  // durante un trascinamento touch la pagina non deve scorrere
  useEffect(() => {
    const el = scroller.current
    if (!el) return
    const block = (e: TouchEvent) => {
      if (session.current?.active) e.preventDefault()
    }
    el.addEventListener('touchmove', block, { passive: false })
    return () => el.removeEventListener('touchmove', block)
  }, [])

  // a fine gesto (o smontando) si tolgono gli ascoltatori
  useEffect(() => () => session.current?.cleanup(), [])

  /** Giorno (indice) e minuti sotto il puntatore. */
  const pointAt = (x: number, y: number): Point => {
    const r = grid.current!.getBoundingClientRect()
    const idx = Math.max(
      0,
      Math.min(days.length - 1, Math.floor(((x - r.left) / r.width) * days.length)),
    )
    const min = Math.max(0, Math.min(1440, ((y - r.top) / HOUR_PX) * 60))
    return { idx, min }
  }
  const anchorAt = (idx: number, y: number): Anchor => {
    const r = grid.current!.getBoundingClientRect()
    const w = r.width / days.length
    return { left: r.left + idx * w, right: r.left + (idx + 1) * w, y }
  }
  const dateAt = (idx: number, min: number) => addMinutes(parseDay(days[idx]), min)

  function liveFor(s: Session, p: Point): Live {
    if (s.kind === 'create') {
      const a = snapMinutes(s.p0.min)
      const b = snapMinutes(p.min)
      return {
        kind: 'create',
        day: days[s.p0.idx],
        start: Math.min(a, b),
        end: Math.max(a, b) + SNAP_MIN,
        moved: a !== b,
      }
    }
    const occ = s.occ!
    if (s.kind === 'move') {
      const delta = round15((p.idx - s.p0.idx) * 1440 + p.min - s.p0.min)
      return {
        kind: 'move',
        occ,
        start: addMinutes(occ.start, delta),
        end: addMinutes(occ.end, delta),
      }
    }
    const end = dateAt(p.idx, round15(p.min))
    const min = addMinutes(occ.start, SNAP_MIN)
    return { kind: 'resize', occ, start: occ.start, end: end < min ? min : end }
  }

  function begin(e: React.PointerEvent, kind: Kind, occ?: Occurrence) {
    if (e.button !== 0 || occ?.ghost || session.current) return
    const touch = e.pointerType !== 'mouse'
    // niente eventi mouse "di compatibilità" dopo il tocco: chiuderebbero subito il foglio aperto
    if (touch) e.preventDefault()
    const s: Session = {
      pointerId: e.pointerId,
      kind,
      occ,
      x0: e.clientX,
      y0: e.clientY,
      p0: pointAt(e.clientX, e.clientY),
      touch,
      active: false,
      timer: 0,
      cleanup: () => {},
    }
    const activate = () => {
      s.active = true
      setLive(liveFor(s, s.p0))
    }
    const end = () => {
      s.cleanup()
      session.current = null
    }
    const onMove = (ev: PointerEvent) => {
      if (ev.pointerId !== s.pointerId) return
      if (!s.active) {
        const dist = Math.hypot(ev.clientX - s.x0, ev.clientY - s.y0)
        if (s.touch && dist > 8) return end() // è uno scroll
        if (!s.touch && dist > 4 && kind === 'move') activate()
        return
      }
      ev.preventDefault()
      const sc = scroller.current
      if (sc) {
        const r = sc.getBoundingClientRect()
        if (ev.clientY < r.top + 32) sc.scrollTop -= 12
        else if (ev.clientY > r.bottom - 32) sc.scrollTop += 12
      }
      const next = liveFor(s, pointAt(ev.clientX, ev.clientY))
      setLive((cur) => (sameLive(cur, next) ? cur : next))
    }
    const onUp = (ev: PointerEvent) => {
      if (ev.pointerId !== s.pointerId) return
      end()
      const at = anchorAt(s.p0.idx, ev.clientY)
      if (!s.active) {
        setLive(null)
        if (kind === 'create') {
          const start = snapMinutes(s.p0.min)
          onCreate(days[s.p0.idx], start, start + 60, at)
        } else if (occ) onOpen(occ)
        return
      }
      const fin = liveFor(s, pointAt(ev.clientX, ev.clientY))
      setLive(null)
      if (fin.kind === 'create') {
        onCreate(fin.day, fin.start, fin.moved ? fin.end : fin.start + 60, at)
        return
      }
      if (
        fin.start.getTime() === fin.occ.start.getTime() &&
        fin.end.getTime() === fin.occ.end.getTime()
      )
        return
      setPending({ key: fin.occ.key, start: fin.start, end: fin.end })
      void onChange(fin.occ, fin.start, fin.end).finally(() => {
        // lascia il tempo alla query di aggiornarsi, così l'evento non "salta" indietro
        window.setTimeout(() => setPending(null), 250)
      })
    }
    const onCancel = (ev: PointerEvent) => {
      if (ev.pointerId !== s.pointerId) return
      end()
      setLive(null)
    }
    window.addEventListener('pointermove', onMove, { passive: false })
    window.addEventListener('pointerup', onUp)
    window.addEventListener('pointercancel', onCancel)
    s.cleanup = () => {
      window.clearTimeout(s.timer)
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
      window.removeEventListener('pointercancel', onCancel)
    }
    session.current = s
    if (touch)
      s.timer = window.setTimeout(() => {
        activate()
        navigator.vibrate?.(15)
      }, LONG_PRESS_MS)
    else if (kind !== 'move') activate()
  }

  // occorrenze da disegnare: quella trascinata nella nuova posizione + le anteprime
  const shown = useMemo(() => {
    const moving =
      live && live.kind !== 'create'
        ? { key: live.occ.key, start: live.start, end: live.end }
        : pending
    let list = moving
      ? occurrences.map((o) =>
          o.key === moving.key ? { ...o, start: moving.start, end: moving.end } : o,
        )
      : occurrences
    if (live?.kind === 'create') {
      const d0 = parseDay(live.day)
      list = [
        ...list,
        ghostOccurrence(
          '__new',
          '(Senza titolo)',
          addMinutes(d0, live.start),
          addMinutes(d0, live.end),
        ),
      ]
    }
    if (drop && dragTodoTitle != null) {
      const start = dateAt(drop.idx, drop.min)
      list = [...list, ghostOccurrence('__todo', dragTodoTitle, start, addMinutes(start, 60))]
    }
    return [...list, ...ghosts]
    // dateAt dipende solo da days
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [occurrences, live, pending, drop, dragTodoTitle, ghosts, days])
  const activeKey = live && live.kind !== 'create' ? live.occ.key : null

  const segments = useMemo(() => days.map((d) => daySegments(shown, d)), [days, shown])
  const allDay = useMemo(() => days.map((d) => allDayFor(occurrences, d)), [days, occurrences])
  const hasAllDay = allDay.some((l) => l.length > 0)
  const cols = { gridTemplateColumns: `repeat(${days.length}, minmax(0, 1fr))` }
  const single = days.length === 1

  const onDragOver = (e: React.DragEvent) => {
    if (!onDropTodo || !e.dataTransfer.types.includes(TODO_DRAG_TYPE)) return
    e.preventDefault()
    e.dataTransfer.dropEffect = 'copy'
    const p = pointAt(e.clientX, e.clientY)
    const next = { idx: p.idx, min: snapMinutes(p.min) }
    setDrop((cur) => (cur && cur.idx === next.idx && cur.min === next.min ? cur : next))
  }
  const onDrop = (e: React.DragEvent) => {
    const id = e.dataTransfer.getData(TODO_DRAG_TYPE)
    setDrop(null)
    if (!id || !onDropTodo) return
    e.preventDefault()
    const p = pointAt(e.clientX, e.clientY)
    onDropTodo(id, dateAt(p.idx, snapMinutes(p.min)))
  }

  return (
    <div className="flex h-full min-h-0 flex-col">
      {/* intestazione giorni */}
      <div className="flex shrink-0 overflow-hidden border-b border-border [scrollbar-gutter:stable]">
        <div className="w-12 shrink-0 md:w-14" />
        <div className="grid flex-1" style={cols}>
          {days.map((d, i) => {
            const isToday = d === today
            return (
              <div
                key={d}
                className={cn(
                  'flex min-w-0 flex-col pt-2',
                  single ? 'items-start pl-2' : 'items-center',
                )}
              >
                <span
                  className={cn(
                    'text-[11px] font-semibold tracking-wide uppercase',
                    isToday ? 'text-calendario' : 'text-muted',
                  )}
                >
                  {WEEKDAY_SHORT[weekdayOf(d)]}
                </span>
                <button
                  type="button"
                  onClick={() => onOpenDay(d)}
                  aria-label={`Apri ${d}`}
                  className={cn(
                    'touch-target mt-0.5 mb-2 flex size-9 items-center justify-center rounded-full text-lg font-medium tabular-nums transition md:size-11 md:text-2xl',
                    isToday ? 'bg-calendario text-white' : 'hover:bg-surface-muted',
                  )}
                >
                  {Number(d.slice(8))}
                </button>
                {/* riga "tutto il giorno" */}
                {hasAllDay && (
                  <div
                    className={cn(
                      'flex w-full flex-col gap-0.5 px-0.5 pb-1',
                      i > 0 && 'border-l border-border',
                    )}
                  >
                    {allDay[i].map((o) => {
                      const color = eventColor(o.event, categories)
                      return (
                        <button
                          key={o.key}
                          type="button"
                          onClick={() => onOpen(o)}
                          className="truncate rounded px-1.5 py-0.5 text-left text-xs font-medium"
                          style={{ background: color, color: textOn(color) }}
                        >
                          {o.event.title}
                        </button>
                      )
                    })}
                  </div>
                )}
              </div>
            )
          })}
        </div>
      </div>

      {/* corpo scorrevole */}
      <div
        ref={scroller}
        tabIndex={0}
        role="region"
        aria-label="Griglia oraria"
        className="relative min-h-0 flex-1 overflow-y-auto select-none [scrollbar-gutter:stable] [-webkit-touch-callout:none]"
        onContextMenu={(e) => e.preventDefault()}
      >
        <div className="relative flex" style={{ height: 24 * HOUR_PX }}>
          <div className="relative w-12 shrink-0 md:w-14">
            {HOURS.slice(1).map((h) => (
              <span
                key={h}
                className="absolute right-2 -translate-y-1/2 text-[10px] text-muted tabular-nums md:text-[11px]"
                style={{ top: h * HOUR_PX }}
              >
                {String(h).padStart(2, '0')}:00
              </span>
            ))}
          </div>
          <div
            ref={grid}
            className={cn(
              'relative grid flex-1',
              live && live.kind !== 'create' && 'cursor-grabbing',
            )}
            style={{
              ...cols,
              backgroundImage: `repeating-linear-gradient(to bottom, var(--ul-border) 0 1px, transparent 1px ${HOUR_PX}px)`,
            }}
            onDragOver={onDragOver}
            onDragLeave={(e) => {
              if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setDrop(null)
            }}
            onDrop={onDrop}
          >
            {days.map((d, i) => (
              <div
                key={d}
                data-day={d}
                className="relative border-l border-border"
                onPointerDown={(e) => {
                  if (e.target === e.currentTarget) begin(e, 'create')
                }}
              >
                {segments[i].map((s) => (
                  <EventBlock
                    key={s.occ.key}
                    s={s}
                    categories={categories}
                    compact={days.length >= 5}
                    dragging={s.occ.key === activeKey}
                    done={!!doneEventIds?.has(s.occ.event.id)}
                    onOpen={onOpen}
                    onPointerDown={(e, kind) => begin(e, kind, s.occ)}
                  />
                ))}
                {d === today && (
                  <div
                    className="pointer-events-none absolute right-0 left-0 z-10"
                    style={{ top: pxOf(nowMin) }}
                    aria-hidden
                  >
                    <div className="h-0.5" style={{ background: NOW_LINE_COLOR }} />
                    <div
                      className="absolute -top-[5px] -left-[6px] size-3 rounded-full"
                      style={{ background: NOW_LINE_COLOR }}
                    />
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}

function sameLive(a: Live | null, b: Live) {
  if (!a || a.kind !== b.kind) return false
  if (a.kind === 'create' && b.kind === 'create')
    return a.day === b.day && a.start === b.start && a.end === b.end
  if (a.kind !== 'create' && b.kind !== 'create')
    return a.start.getTime() === b.start.getTime() && a.end.getTime() === b.end.getTime()
  return false
}

function EventBlock({
  s,
  categories,
  compact,
  dragging,
  done,
  onOpen,
  onPointerDown,
}: {
  s: Segment
  categories: Map<ID, CalendarCategory>
  compact: boolean
  dragging: boolean
  done: boolean
  onOpen: (o: Occurrence) => void
  onPointerDown: (e: React.PointerEvent, kind: 'move' | 'resize') => void
}) {
  const { occ } = s
  const color = eventColor(occ.event, categories)
  const height = Math.max(pxOf(s.bottom - s.top) - 1, 16)
  const short = height < 34
  const time = `${formatTime(occ.start)} – ${formatTime(occ.end)}`
  const ghost = !!occ.ghost
  return (
    <div
      role="button"
      tabIndex={ghost ? -1 : 0}
      aria-label={`${occ.event.title}, ${time}`}
      title={ghost ? undefined : `${occ.event.title}\n${time}`}
      onPointerDown={(e) => {
        e.stopPropagation()
        onPointerDown(e, 'move')
      }}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault()
          onOpen(occ)
        }
      }}
      className={cn(
        'group absolute z-[1] touch-pan-y overflow-hidden rounded-md px-1.5 text-left leading-tight ring-1 ring-surface transition-shadow hover:z-[2] hover:shadow-md',
        ghost ? 'pointer-events-none z-[3] opacity-85 shadow-lg' : 'cursor-pointer',
        dragging && 'z-[3] opacity-90 shadow-xl',
        short ? 'py-0' : 'py-1',
        s.cutStart && 'rounded-t-none',
        s.cutEnd && 'rounded-b-none',
      )}
      style={{
        top: pxOf(s.top),
        height,
        // durante il trascinamento occupa tutta la colonna, come in Google Calendar
        left: dragging || ghost ? '1px' : `calc(${(s.col / s.cols) * 100}% + 1px)`,
        width:
          dragging || ghost
            ? 'calc(100% - 6px)'
            : `calc(${(s.span / s.cols) * 100}% - ${s.col + s.span === s.cols ? 6 : 2}px)`,
        background: color,
        color: textOn(color),
      }}
    >
      {short ? (
        <span className={cn('block truncate text-[11px]', done && 'line-through opacity-80')}>
          {done && <Check className="mr-0.5 inline size-3" strokeWidth={3} aria-hidden />}
          <span className="font-semibold">{occ.event.title}</span>
          {!compact && <span className="opacity-90">, {formatTime(occ.start)}</span>}
        </span>
      ) : (
        <>
          <span
            className={cn(
              'block truncate text-xs font-semibold',
              done && 'line-through opacity-80',
            )}
          >
            {done && <Check className="mr-0.5 inline size-3.5" strokeWidth={3} aria-hidden />}
            {occ.event.title}
          </span>
          <span className="block truncate text-[11px] opacity-90">{time}</span>
        </>
      )}
      {!ghost && !s.cutEnd && (
        <span
          aria-hidden
          className="absolute inset-x-0 bottom-0 h-2 cursor-ns-resize"
          onPointerDown={(e) => {
            e.stopPropagation()
            onPointerDown(e, 'resize')
          }}
        >
          <span className="mx-auto mt-0.5 hidden h-1 w-6 rounded-full bg-current opacity-50 group-hover:block" />
        </span>
      )}
    </div>
  )
}
