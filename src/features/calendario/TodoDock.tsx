import { useEffect } from 'react'
import { GripVertical } from 'lucide-react'
import { db } from '@/db/db'
import { useLive } from '@/db/hooks'
import type { Todo } from '@/db/types'
import { ensureRecurringForDay, useTodos } from '@/features/personale/todo/api'
import { useToday } from '@/lib/useToday'
import { TODO_DRAG_TYPE } from './layout'

/** Sidebar PC: to-do di oggi non ancora pianificate, da trascinare sulla griglia. */
export function TodoDock({ onDragTodo }: { onDragTodo: (t: Todo | null) => void }) {
  const today = useToday()
  const todos = useTodos(today)
  const ids = todos.map((t) => t.id)
  const scheduled = useLive(
    async () =>
      new Set(
        (await db.events.where('todoId').anyOf(ids).toArray()).map((e) => e.todoId as string),
      ),
    [ids.join(',')],
    new Set<string>(),
  )
  useEffect(() => {
    void ensureRecurringForDay(today)
  }, [today])

  const open = todos.filter((t) => t.status === 'open' && !scheduled.has(t.id))
  return (
    <div>
      <h3 className="mb-1 px-2 text-sm font-semibold">To-do da pianificare</h3>
      {open.length === 0 ? (
        <p className="px-2 text-xs text-muted">
          {todos.length
            ? 'Le to-do di oggi sono tutte pianificate o fatte.'
            : 'Nessuna to-do per oggi.'}
        </p>
      ) : (
        <>
          <ul className="flex flex-col gap-1">
            {open.map((t) => (
              <li
                key={t.id}
                draggable
                onDragStart={(e) => {
                  e.dataTransfer.setData(TODO_DRAG_TYPE, t.id)
                  e.dataTransfer.setData('text/plain', t.title)
                  e.dataTransfer.effectAllowed = 'copy'
                  onDragTodo(t)
                }}
                onDragEnd={() => onDragTodo(null)}
                className="flex min-h-9 cursor-grab items-center gap-2 rounded-xl bg-surface px-2 text-sm shadow-xs ring-1 ring-border active:cursor-grabbing"
              >
                <GripVertical className="size-4 shrink-0 text-muted/70" aria-hidden />
                <span className="truncate">{t.title}</span>
              </li>
            ))}
          </ul>
          <p className="mt-2 px-2 text-xs text-muted">
            Trascinale nella griglia per creare un blocco.
          </p>
        </>
      )}
    </div>
  )
}
