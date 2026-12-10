import { useAddictions, useDayTotals, formatAmount } from '@/features/personale/dipendenze/api'
import type { DayKey } from '@/db/types'
import { cn } from '@/lib/cn'
import { relativeDayLabel } from '@/lib/dates'
import { limitTone, toneTextClass } from '@/lib/status'

/** Riepilogo delle dipendenze di un giorno (sotto la domanda "Hai rispettato i tuoi limiti?"). */
export function AddictionSummary({ day }: { day: DayKey }) {
  const addictions = useAddictions()
  const totals = useDayTotals(day)
  if (!addictions.length) return null
  return (
    <div className="rounded-2xl bg-surface-muted p-4">
      <div className="mb-2 text-sm font-medium text-muted">
        Dipendenze · {relativeDayLabel(day).toLowerCase()}
      </div>
      <ul className="flex flex-col gap-2">
        {addictions.map((a) => {
          const total = totals[a.id] ?? 0
          const tone = limitTone(total, a.dailyLimit)
          return (
            <li key={a.id} className="flex items-center gap-3 text-sm">
              <span className="text-lg">{a.emoji}</span>
              <span className="min-w-0 flex-1 truncate">{a.name}</span>
              <span
                className={cn(
                  'font-semibold tabular-nums',
                  a.dailyLimit ? toneTextClass[tone] : undefined,
                )}
              >
                {formatAmount(a, total)}
                {a.dailyLimit ? (
                  <span className="font-normal text-muted"> / {formatAmount(a, a.dailyLimit)}</span>
                ) : null}
              </span>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
