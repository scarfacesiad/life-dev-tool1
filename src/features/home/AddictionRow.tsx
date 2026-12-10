import { Minus, Play, Square } from 'lucide-react'
import { IconButton, ProgressBar } from '@/components/ui'
import type { Addiction } from '@/db/types'
import { cn } from '@/lib/cn'
import { limitTone } from '@/lib/status'
import { useNow } from '@/lib/useNow'
import {
  addEvent,
  formatAmount,
  removeLastEvent,
  startTimer,
  stopTimer,
} from '@/features/personale/dipendenze/api'
import {
  cardToneStyle,
  formatElapsed,
  LIMIT_TONE_TOKEN,
} from '@/features/personale/dipendenze/format'

/** Riga compatta di una dipendenza con +1 / –1 o timer (Home e foglio "+"). */
export function AddictionRow({
  addiction,
  total,
  day,
}: {
  addiction: Addiction
  total: number
  day: string
}) {
  const tone = limitTone(total, addiction.dailyLimit)
  const running = !!addiction.timerStartedAt
  const now = useNow(1000, running)
  const elapsedMin = running ? (now - new Date(addiction.timerStartedAt!).getTime()) / 60000 : 0
  const shown = total + (running ? Math.floor(elapsedMin) : 0)
  const limit = addiction.dailyLimit

  return (
    <div
      className={cn(
        'flex min-w-0 items-center gap-3 rounded-3xl p-2.5',
        tone === 'ok' && 'bg-surface-muted',
      )}
      style={cardToneStyle(tone)}
    >
      <span
        className="flex size-11 shrink-0 items-center justify-center rounded-full bg-surface text-xl"
        aria-hidden
      >
        {addiction.emoji}
      </span>
      <div className="min-w-0 flex-1">
        <div className="truncate text-sm font-semibold">{addiction.name}</div>
        <div className="flex items-baseline gap-1 text-sm tabular-nums">
          <span className="text-lg leading-tight font-bold">{formatAmount(addiction, shown)}</span>
          {limit != null && <span className="text-muted">/ {formatAmount(addiction, limit)}</span>}
          {tone === 'over' && <span className="ml-1 text-xs font-semibold text-danger">oltre</span>}
        </div>
        {limit != null && (
          <ProgressBar
            className="mt-1"
            height="sm"
            value={shown / limit}
            color={LIMIT_TONE_TOKEN[tone]}
            label={`${addiction.name}: progresso rispetto al limite`}
          />
        )}
      </div>
      {addiction.kind === 'count' ? (
        <div className="flex shrink-0 gap-1.5">
          <IconButton
            label={`${addiction.name}: togli 1`}
            variant="light"
            disabled={total <= 0}
            onClick={() => removeLastEvent(addiction.id, day)}
          >
            <Minus className="size-4" />
          </IconButton>
          <IconButton
            label={`${addiction.name}: aggiungi 1`}
            variant="primary"
            onClick={() => {
              void addEvent(addiction.id, 1)
              navigator.vibrate?.(15)
            }}
          >
            <span className="text-sm font-bold">+1</span>
          </IconButton>
        </div>
      ) : (
        <button
          type="button"
          aria-label={running ? `${addiction.name}: ferma timer` : `${addiction.name}: avvia timer`}
          onClick={() => (running ? stopTimer(addiction) : startTimer(addiction))}
          className={cn(
            'inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-full px-4 text-sm font-semibold transition active:scale-95',
            running ? 'bg-surface-strong text-on-strong' : 'bg-accent text-on-accent shadow-glow',
          )}
        >
          {running ? (
            <>
              <Square className="size-3.5 fill-current" />
              <span className="tabular-nums">{formatElapsed(elapsedMin)}</span>
            </>
          ) : (
            <>
              <Play className="size-3.5 fill-current" />
              Avvia
            </>
          )}
        </button>
      )}
    </div>
  )
}
