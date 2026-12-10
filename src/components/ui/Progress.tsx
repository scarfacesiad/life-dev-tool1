import { cn } from '@/lib/cn'
import { tokenVar, type Token } from '@/theme/tokens'

const clamp01 = (n: number) => (Number.isFinite(n) ? Math.min(1, Math.max(0, n)) : 0)

/** Barra di progresso a pillola (stile "2,340/8000"). `value` 0..1. */
export function ProgressBar({
  value,
  color = 'accent',
  className,
  label,
  height = 'md',
}: {
  value: number
  color?: Token
  className?: string
  label?: string
  height?: 'sm' | 'md' | 'lg'
}) {
  const h = { sm: 'h-2', md: 'h-3', lg: 'h-5' }[height]
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(clamp01(value) * 100)}
      className={cn('w-full overflow-hidden rounded-full bg-surface-muted', h, className)}
    >
      <div
        className="h-full rounded-full transition-[width] duration-500"
        style={{ width: `${clamp01(value) * 100}%`, background: tokenVar(color) }}
      />
    </div>
  )
}

/** Anello di progresso (stile app fitness). `value` 0..1. */
export function ProgressRing({
  value,
  size = 56,
  stroke = 6,
  color = 'accent',
  track = 'surface-muted',
  children,
  className,
  label,
}: {
  value: number
  size?: number
  stroke?: number
  color?: Token
  track?: Token
  children?: React.ReactNode
  className?: string
  label?: string
}) {
  const r = (size - stroke) / 2
  const c = 2 * Math.PI * r
  return (
    <div
      className={cn('relative inline-flex shrink-0 items-center justify-center', className)}
      style={{ width: size, height: size }}
      {...(label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true })}
    >
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={tokenVar(track)} strokeWidth={stroke} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={tokenVar(color)}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - clamp01(value))}
          style={{ transition: 'stroke-dashoffset 500ms ease' }}
        />
      </svg>
      {children && <div className="absolute inset-0 flex items-center justify-center">{children}</div>}
    </div>
  )
}
