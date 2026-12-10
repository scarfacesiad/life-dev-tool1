import { useState } from 'react'
import { useSortable } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import {
  ArrowRight,
  CalendarClock,
  Check,
  GripVertical,
  Pencil,
  Repeat,
  Trash2,
} from 'lucide-react'
import { Menu, type MenuItem } from '@/components/ui'
import type { CalendarEvent, Todo } from '@/db/types'
import { cn } from '@/lib/cn'
import { formatDayShort, formatTime, toDayKey } from '@/lib/dates'
import { deleteTodo, renameTodo } from './api'

export function TodoItem({
  todo,
  isPast,
  moveLabel,
  onToggle,
  onMove,
  extraMenu = [],
  scheduled,
}: {
  todo: Todo
  /** Blocco nel calendario collegato. */
  scheduled?: CalendarEvent
  isPast: boolean
  moveLabel: string
  onToggle: () => void
  onMove: () => void
  extraMenu?: MenuItem[]
}) {
  const [editing, setEditing] = useState(false)
  const [title, setTitle] = useState(todo.title)
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: todo.id,
    disabled: todo.status === 'moved',
  })
  const style = { transform: CSS.Transform.toString(transform), transition }
  const done = todo.status === 'done'
  const moved = todo.status === 'moved'
  const missed = isPast && todo.status === 'open'

  const commit = async () => {
    setEditing(false)
    await renameTodo(todo, title)
  }

  return (
    <li
      ref={setNodeRef}
      style={style}
      className={cn(
        'flex min-h-14 items-center gap-1 rounded-2xl bg-surface pr-1 pl-1',
        isDragging && 'relative z-10 shadow-soft ring-2 ring-accent/40',
        moved && 'opacity-60',
      )}
    >
      <button
        type="button"
        aria-label="Trascina per riordinare"
        className={cn(
          'flex h-11 w-7 shrink-0 cursor-grab touch-none items-center justify-center text-muted/60 active:cursor-grabbing',
          moved && 'invisible',
        )}
        {...attributes}
        {...listeners}
      >
        <GripVertical className="size-4" />
      </button>
      <button
        type="button"
        role="checkbox"
        aria-checked={done}
        aria-label={
          done ? `Segna "${todo.title}" come da fare` : `Segna "${todo.title}" come fatta`
        }
        disabled={moved}
        onClick={onToggle}
        className="flex size-11 shrink-0 items-center justify-center"
      >
        <span
          className={cn(
            'flex size-7 items-center justify-center rounded-full border-2 transition',
            done
              ? 'border-success bg-success text-white'
              : missed
                ? 'border-danger'
                : 'border-border',
          )}
        >
          {done && <Check className="size-4" strokeWidth={3} />}
        </span>
      </button>

      <div className="min-w-0 flex-1 py-2">
        {editing ? (
          <input
            autoFocus
            aria-label="Titolo"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            onBlur={commit}
            onKeyDown={(e) => {
              if (e.key === 'Enter') commit()
              if (e.key === 'Escape') {
                setTitle(todo.title)
                setEditing(false)
              }
            }}
            className="w-full rounded-lg bg-surface-muted px-2 py-1 outline-none"
          />
        ) : (
          <button
            type="button"
            className={cn('block w-full text-left break-words', done && 'text-muted line-through')}
            onClick={() => !moved && setEditing(true)}
          >
            {todo.title}
          </button>
        )}
        <div className="flex flex-wrap gap-x-2 text-xs text-muted">
          {todo.recurrenceId && (
            <span className="inline-flex items-center gap-1">
              <Repeat className="size-3" aria-hidden /> ricorrente
            </span>
          )}
          {scheduled && (
            <span className="inline-flex items-center gap-1 text-calendario">
              <CalendarClock className="size-3" aria-hidden />
              {toDayKey(new Date(scheduled.start)) !== todo.day &&
                `${formatDayShort(toDayKey(new Date(scheduled.start)))}, `}
              {formatTime(scheduled.start)}–{formatTime(scheduled.end)}
            </span>
          )}
          {moved && todo.movedTo && <span>spostata a {formatDayShort(todo.movedTo)}</span>}
          {missed && <span className="text-danger">non completata</span>}
        </div>
      </div>

      {!moved && (
        <Menu
          items={[
            {
              label: 'Modifica',
              icon: <Pencil className="size-4" />,
              onSelect: () => setEditing(true),
            },
            ...(done
              ? []
              : [{ label: moveLabel, icon: <ArrowRight className="size-4" />, onSelect: onMove }]),
            ...extraMenu,
            {
              label: 'Elimina',
              icon: <Trash2 className="size-4" />,
              onSelect: () => deleteTodo(todo),
              danger: true,
            },
          ]}
        />
      )}
    </li>
  )
}
