import { useEffect } from 'react'
import { useToast } from '@/components/ui'
import { formatEuro } from '@/lib/money'
import { monthOfDay } from '@/lib/dates'
import { useToday } from '@/lib/useToday'
import { closeMonthlyPeriods, newlyExceededCaps, useGoalsMaybe } from './api'

/**
 * Lavori in background degli obiettivi, sempre montato:
 * - chiude i mesi passati degli obiettivi Money mensili (storico raggiunto/mancato);
 * - mostra un toast quando il tetto di spesa del mese viene superato (una volta per mese).
 */
export function GoalsSync() {
  const today = useToday()
  const goals = useGoalsMaybe()
  const toast = useToast()
  const month = monthOfDay(today)

  useEffect(() => {
    void closeMonthlyPeriods(today)
  }, [today])

  useEffect(() => {
    if (!goals) return
    void newlyExceededCaps(goals, month).then((fresh) => {
      for (const g of fresh)
        toast.show(
          `Hai superato il tetto di spesa del mese: ${formatEuro(Math.round((g.currentValue ?? 0) * 100))} su ${formatEuro(Math.round((g.targetValue ?? 0) * 100))}`,
          { kind: 'error', duration: 8000 },
        )
    })
  }, [goals, month, toast])

  return null
}
