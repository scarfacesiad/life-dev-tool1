import { useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { ChevronRight, MessageCircleHeart } from 'lucide-react'
import { Button, Card, Sheet } from '@/components/ui'
import type { DayKey } from '@/db/types'
import { useToday } from '@/lib/useToday'
import { LATE_DEADLINE } from './logic'
import { useCheckinReminderDay } from './useReminder'

function reminderText(day: DayKey, today: DayKey) {
  return day === today
    ? {
        title: 'Check-in di oggi non ancora fatto',
        body: 'Bastano un paio di minuti: 5 domande veloci, un tap ciascuna.',
      }
    : {
        title: 'Check-in di ieri non ancora fatto',
        body: `Puoi ancora farlo fino alle ${LATE_DEADLINE} di oggi.`,
      }
}

/**
 * Promemoria in app (fallback delle notifiche): dopo l'orario del check-in, se non è fatto,
 * si apre un modal **una volta per apertura dell'app**. Sempre montato (come GoalsSync).
 */
export function CheckinReminder() {
  const day = useCheckinReminderDay()
  const today = useToday()
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const [dismissed, setDismissed] = useState(false)

  const open =
    !!day && !dismissed && !pathname.startsWith('/checkin') && !pathname.startsWith('/dev')
  if (!day) return null
  const t = reminderText(day, today)

  return (
    <Sheet open={open} onClose={() => setDismissed(true)} placement="center" size="sm">
      <div className="flex flex-col items-center pt-2 text-center">
        <span className="flex size-16 items-center justify-center rounded-full bg-checkin/15 text-3xl">
          🌙
        </span>
        <h2 className="mt-4 text-xl font-semibold">{t.title}</h2>
        <p className="mt-2 text-sm text-muted">{t.body}</p>
        <div className="mt-6 flex w-full gap-3">
          <Button variant="secondary" className="flex-1" onClick={() => setDismissed(true)}>
            Più tardi
          </Button>
          <Button
            className="flex-1"
            onClick={() => {
              setDismissed(true)
              navigate(`/checkin?day=${day}`)
            }}
          >
            Fai il check-in
          </Button>
        </div>
      </div>
    </Sheet>
  )
}

/** Banner per la Home: resta visibile finché il check-in da fare non è fatto. */
export function CheckinBanner({ className }: { className?: string }) {
  const day = useCheckinReminderDay()
  const today = useToday()
  const navigate = useNavigate()
  if (!day) return null
  const t = reminderText(day, today)
  return (
    <Card className={className} padded={false}>
      <button
        type="button"
        onClick={() => navigate(`/checkin?day=${day}`)}
        className="flex w-full items-center gap-4 p-4 text-left"
      >
        <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-checkin/15 text-checkin">
          <MessageCircleHeart className="size-5" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block font-semibold">{t.title}</span>
          <span className="block text-sm text-muted">{t.body}</span>
        </span>
        <ChevronRight className="size-5 shrink-0 text-muted" />
      </button>
    </Card>
  )
}
