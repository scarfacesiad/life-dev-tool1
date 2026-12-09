import { Archive, History, Minus, Pencil, Play, Square, Trash2 } from 'lucide-react'
import { Button, Card, IconButton, Menu, ProgressBar } from '@/components/ui'
import type { Addiction } from '@/db/types'
import { cn } from '@/lib/cn'
import { limitTone, type Tone } from '@/lib/status'
import { useNow } from '@/lib/useNow'
import type { Token } from '@/theme/tokens'
import { addEvent, formatAmount, removeLastEvent, startTimer, stopTimer } from './api'

const toneToken: Record<Tone, Token> = { ok: 'success', warn: 'warning', over: 'danger' }

function cardToneStyle(tone: Tone): React.CSSProperties | undefined {
  if (tone === 'ok') return undefined
  const v = tone === 'warn' ? 'var(--ul-warning)' : 'var(--ul-danger)'
  return {
    background: `color-mix(in srgb, ${v} 16%, var(--ul-surface))`,
    boxShadow: `inset 0 0 0 2px color-mix(in srgb, ${v} 55%, transparent)`,
  }
}

export interface AddictionCardActions {
  onEdit: () => void
  onHistory: () => void
  onArchive: () => void
  onDelete: () => void
  onAddMinutes: () => void
}

export function AddictionCard({
  addiction,
  total,
  day,
  actions,
  footer,
  compact,
}: {
  addiction: Addiction
  total: number
  day: string
  actions?: AddictionCardActions
  footer?: React.ReactNode
  /** Versione ridotta (Home). */
  compact?: boolean
}) {
  const tone = limitTone(total, addiction.dailyLimit)
  const running = !!addiction.timerStartedAt
  const now = useNow(1000, running)
  const elapsedMin = running ? (now - new Date(addiction.timerStartedAt!).getTime()) / 60000 : 0
  const shownTotal = total + (running ? Math.floor(elapsedMin) : 0)

  return (
    <Card className={cn('flex flex-col transition-colors', compact && 'p-4')} style={cardToneStyle(tone)}>
      <div className="flex items-center gap-3">
        <span
          className="flex size-11 shrink-0 items-center justify-center rounded-full text-xl"
          style={{ background: `color-mix(in srgb, ${addiction.color} 18%, transparent)` }}
          aria-hidden
        >
          {addiction.emoji}
        </span>
        <div className="min-w-0 flex-1">
          <h3 className="truncate font-semibold">{addiction.name}</h3>
          <p className="text-xs text-muted">
            {addiction.dailyLimit != null
              ? `Limite ${formatAmount(addiction, addiction.dailyLimit)} al giorno`
              : 'Nessun limite'}
          </p>
        </div>
        {actions && (
          <Menu
            items={[
              { label: 'Storico e modifica orari', icon: <History className="size-4" />, onSelect: actions.onHistory },
              { label: 'Modifica', icon: <Pencil className="size-4" />, onSelect: actions.onEdit },
              { label: 'Archivia', icon: <Archive className="size-4" />, onSelect: actions.onArchive },
              { label: 'Elimina', icon: <Trash2 className="size-4" />, onSelect: actions.onDelete, danger: true },
            ]}
          />
        )}
      </div>

      <div className={cn('flex items-end justify-between gap-2', compact ? 'mt-3' : 'mt-5')}>
        <div>
          <span className={cn('font-bold tracking-tight tabular-nums', compact ? 'text-3xl' : 'text-4xl')}>
            {formatAmount(addiction, shownTotal)}
          </span>
          {addiction.dailyLimit != null && (
            <span className="ml-1 text-base font-semibold text-muted">
              / {formatAmount(addiction, addiction.dailyLimit)}
            </span>
          )}
          <div className="text-xs text-muted">oggi</div>
        </div>
        {tone !== 'ok' && (
          <span
            className={cn('rounded-full px-2.5 py-1 text-xs font-semibold', tone === 'warn' ? 'text-warning' : 'text-danger')}
            style={{ background: `color-mix(in srgb, var(--ul-${toneToken[tone]}) 16%, transparent)` }}
          >
            {tone === 'warn' ? 'Vicino al limite' : 'Limite superato'}
          </span>
        )}
      </div>

      {addiction.dailyLimit != null && (
        <ProgressBar
          className="mt-3"
          height="sm"
          value={shownTotal / addiction.dailyLimit}
          color={toneToken[tone]}
          label={`${addiction.name}: progresso rispetto al limite`}
        />
      )}

      <div className={cn('flex gap-2', compact ? 'mt-3' : 'mt-5')}>
        {addiction.kind === 'count' ? (
          <>
            <IconButton
              label={`${addiction.name}: togli 1`}
              size={compact ? 'md' : 'lg'}
              disabled={total <= 0}
              onClick={() => removeLastEvent(addiction.id, day)}
            >
              <Minus className="size-5" />
            </IconButton>
            <Button
              className="flex-1"
              size={compact ? 'md' : 'lg'}
              onClick={() => {
                addEvent(addiction.id, 1)
                navigator.vibrate?.(15)
              }}
              aria-label={`${addiction.name}: aggiungi 1`}
            >
              <span className="text-lg font-bold">+1</span>
            </Button>
          </>
        ) : (
          <>
            <Button
              className="flex-1"
              size={compact ? 'md' : 'lg'}
              variant={running ? 'strong' : 'primary'}
              aria-label={running ? `${addiction.name}: ferma timer` : `${addiction.name}: avvia timer`}
              icon={running ? <Square className="size-4 fill-current" /> : <Play className="size-4 fill-current" />}
              onClick={() => (running ? stopTimer(addiction) : startTimer(addiction))}
            >
              {running ? <span className="tabular-nums">{formatElapsed(elapsedMin)}</span> : 'Avvia'}
            </Button>
            {actions && (
              <Button variant="secondary" size={compact ? 'md' : 'lg'} onClick={actions.onAddMinutes}>
                +min
              </Button>
            )}
          </>
        )}
      </div>
      {footer}
    </Card>
  )
}

function formatElapsed(min: number) {
  const totalSec = Math.floor(min * 60)
  const h = Math.floor(totalSec / 3600)
  const m = Math.floor((totalSec % 3600) / 60)
  const s = totalSec % 60
  const mm = String(m).padStart(2, '0')
  const ss = String(s).padStart(2, '0')
  return h ? `${h}:${mm}:${ss}` : `${m}:${ss}`
}
