import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Clock, Tag, Timer } from 'lucide-react'
import { Button, Sheet, TimeInput, useToast } from '@/components/ui'
import { useSetting } from '@/db/settings'
import type { Todo } from '@/db/types'
import { atTime, scheduleTodo, useCalendarCategories } from '@/features/calendario/api'
import { CategoryChips, DateInput } from '@/features/calendario/EventSheets'
import { calendarToday } from '@/features/calendario/layout'
import { cn } from '@/lib/cn'
import { formatMinutes } from '@/lib/dates'
import { minutesToTime } from '@/lib/time'

const DURATIONS = [15, 30, 45, 60, 90, 120]

/** "Pianifica": trasforma la to-do in un blocco di tempo nel calendario. */
export function PlanSheet({ todo, onClose }: { todo: Todo | null; onClose: () => void }) {
  if (!todo) return null
  return <PlanSheetInner key={todo.id} todo={todo} onClose={onClose} />
}

function PlanSheetInner({ todo, onClose }: { todo: Todo; onClose: () => void }) {
  const toast = useToast()
  const navigate = useNavigate()
  const categories = useCalendarCategories()
  const { defaultCategoryId } = useSetting('calendar')
  const now = new Date()
  const isToday = todo.day === calendarToday(now)
  const [day, setDay] = useState(todo.day)
  const [start, setStart] = useState(
    minutesToTime(isToday ? Math.min(23 * 60, (now.getHours() + 1) * 60) : 9 * 60),
  )
  const [minutes, setMinutes] = useState(60)
  const [categoryId, setCategoryId] = useState(
    defaultCategoryId && categories.some((c) => c.id === defaultCategoryId)
      ? defaultCategoryId
      : null,
  )
  const [saving, setSaving] = useState(false)

  async function save() {
    if (saving) return
    setSaving(true)
    try {
      await scheduleTodo(todo, atTime(day, start), minutes, categoryId)
      onClose()
      toast.show(`Pianificata alle ${start}`, {
        kind: 'success',
        action: { label: 'Apri', onClick: () => navigate(`/calendario?v=day&d=${day}`) },
      })
    } finally {
      setSaving(false)
    }
  }

  return (
    <Sheet
      open
      onClose={onClose}
      title="Pianifica nel calendario"
      size="sm"
      footer={
        <>
          <Button variant="secondary" className="flex-1" onClick={onClose}>
            Annulla
          </Button>
          <Button className="flex-1" onClick={() => void save()} disabled={saving}>
            Pianifica
          </Button>
        </>
      }
    >
      <p className="mb-4 font-semibold break-words">{todo.title}</p>
      <div className="flex flex-col gap-4">
        <div className="flex gap-3">
          <Clock className="mt-3 size-5 shrink-0 text-muted" />
          <div className="flex min-w-0 flex-1 flex-col gap-2">
            <DateInput label="Giorno" value={day} onChange={setDay} />
            <TimeInput ariaLabel="Inizio" value={start} allowEmpty={false} onChange={setStart} />
          </div>
        </div>
        <div className="flex gap-3">
          <Timer className="mt-2 size-5 shrink-0 text-muted" />
          <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Durata">
            {DURATIONS.map((m) => (
              <button
                key={m}
                type="button"
                role="radio"
                aria-checked={minutes === m}
                onClick={() => setMinutes(m)}
                className={cn(
                  'min-h-9 rounded-full border px-3 text-sm transition',
                  minutes === m
                    ? 'border-text bg-surface font-semibold'
                    : 'border-border text-muted',
                )}
              >
                {formatMinutes(m)}
              </button>
            ))}
          </div>
        </div>
        <div className="flex gap-3">
          <Tag className="mt-2 size-5 shrink-0 text-muted" />
          <CategoryChips
            categories={categories}
            value={categoryId}
            onChange={setCategoryId}
            small
          />
        </div>
      </div>
    </Sheet>
  )
}
