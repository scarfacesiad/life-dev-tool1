import { TextArea } from '@/components/ui'
import type { CheckinAnswerType } from '@/db/types'
import { cn } from '@/lib/cn'
import { SCALE5_EMOJI, SCALE5_LABELS, YES_NO, YES_PARTIAL_NO } from './logic'

interface Props {
  type: CheckinAnswerType
  value: number | string | null
  onChange: (v: number | string | null) => void
  /** Chiamato dopo un tap su una scelta (per passare alla domanda successiva). */
  onPick?: () => void
}

const choiceBase =
  'flex flex-col items-center justify-center gap-1.5 rounded-2xl border-2 transition select-none active:scale-95'
const choiceState = (on: boolean) =>
  on
    ? 'border-checkin bg-checkin/12 text-text'
    : 'border-transparent bg-surface-muted text-muted hover:text-text'

/** Risposta di una domanda del check-in: una scelta con un tap (o testo). */
export function AnswerInput({ type, value, onChange, onPick }: Props) {
  const pick = (v: number) => {
    onChange(value === v ? null : v)
    if (value !== v) onPick?.()
  }

  if (type === 'scale5')
    return (
      <div className="grid grid-cols-5 gap-2" role="radiogroup">
        {SCALE5_EMOJI.map((emoji, i) => {
          const v = i + 1
          return (
            <button
              key={v}
              type="button"
              role="radio"
              aria-checked={value === v}
              aria-label={`${v} – ${SCALE5_LABELS[i]}`}
              onClick={() => pick(v)}
              className={cn(
                choiceBase,
                'aspect-square min-h-16 md:aspect-auto md:py-4',
                choiceState(value === v),
              )}
            >
              <span
                className={cn(
                  'text-3xl transition md:text-4xl',
                  value === v ? 'scale-110' : 'grayscale-[40%]',
                )}
              >
                {emoji}
              </span>
              <span className="hidden text-xs font-medium sm:block">{SCALE5_LABELS[i]}</span>
            </button>
          )
        })}
      </div>
    )

  if (type === 'slider10')
    return (
      <div>
        <div className="mb-3 text-center text-5xl font-bold tracking-tight tabular-nums">
          {typeof value === 'number' ? value : '–'}
          <span className="text-2xl font-semibold text-muted">/10</span>
        </div>
        <div className="grid grid-cols-10 gap-1 rounded-2xl bg-surface-muted p-1" role="radiogroup">
          {Array.from({ length: 10 }, (_, i) => {
            const v = i + 1
            const filled = typeof value === 'number' && v <= value
            return (
              <button
                key={v}
                type="button"
                role="radio"
                aria-checked={value === v}
                aria-label={String(v)}
                onClick={() => pick(v)}
                className={cn(
                  'min-h-12 rounded-xl text-sm font-semibold tabular-nums transition active:scale-95',
                  filled ? 'bg-checkin text-white' : 'text-muted hover:bg-surface',
                )}
                style={filled ? { opacity: 0.45 + (0.55 * v) / 10 } : undefined}
              >
                {v}
              </button>
            )
          })}
        </div>
        <div className="mt-1.5 flex justify-between px-1 text-xs text-muted">
          <span>Scarico</span>
          <span>Al massimo</span>
        </div>
      </div>
    )

  if (type === 'yesno' || type === 'yesPartialNo') {
    const options = type === 'yesno' ? YES_NO : YES_PARTIAL_NO
    return (
      <div
        className={cn('grid gap-2', options.length === 3 ? 'grid-cols-3' : 'grid-cols-2')}
        role="radiogroup"
      >
        {options.map((o) => (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={value === o.value}
            onClick={() => pick(o.value)}
            className={cn(choiceBase, 'min-h-20 py-3', choiceState(value === o.value))}
          >
            <span className="text-2xl">{o.emoji}</span>
            <span className="text-sm font-semibold">{o.label}</span>
          </button>
        ))}
      </div>
    )
  }

  return (
    <TextArea
      aria-label="Risposta"
      rows={3}
      maxLength={280}
      placeholder="Scrivi qui…"
      value={typeof value === 'string' ? value : ''}
      onChange={(e) => onChange(e.target.value)}
    />
  )
}
