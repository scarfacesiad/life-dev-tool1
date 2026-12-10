import { cn } from '@/lib/cn'

export type CardVariant = 'solid' | 'muted' | 'strong' | 'accent'

const variantClass: Record<CardVariant, string> = {
  solid: 'bg-surface text-text shadow-soft',
  muted: 'bg-surface-muted text-text',
  strong: 'bg-surface-strong text-on-strong shadow-soft',
  accent: 'bg-accent text-on-accent shadow-glow',
}

export interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: CardVariant
  padded?: boolean
}

export function Card({ variant = 'solid', padded = true, className, ...rest }: CardProps) {
  return (
    <div
      className={cn('min-w-0 rounded-card', variantClass[variant], padded && 'p-5', className)}
      {...rest}
    />
  )
}

export function CardHeader({
  title,
  subtitle,
  icon,
  action,
  className,
}: {
  title: React.ReactNode
  subtitle?: React.ReactNode
  icon?: React.ReactNode
  action?: React.ReactNode
  className?: string
}) {
  return (
    <div className={cn('mb-4 flex flex-wrap items-start gap-3', className)}>
      {icon && <div className="shrink-0">{icon}</div>}
      <div className="min-w-0 flex-1">
        <h3 className="truncate text-base leading-tight font-semibold">{title}</h3>
        {subtitle && <p className="mt-0.5 text-sm opacity-70">{subtitle}</p>}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  )
}

/** Numero grande con etichetta piccola sopra (stile "Steps 2.340"). */
export function Stat({
  label,
  value,
  unit,
  hint,
  className,
}: {
  label: React.ReactNode
  value: React.ReactNode
  unit?: React.ReactNode
  hint?: React.ReactNode
  className?: string
}) {
  return (
    <div className={cn('min-w-0', className)}>
      <div className="text-sm opacity-60">{label}</div>
      <div className="mt-1 text-2xl leading-none font-bold tracking-tight">
        {value}
        {unit && <span className="ml-0.5 text-base font-semibold">{unit}</span>}
      </div>
      {hint && <div className="mt-1 text-xs opacity-60">{hint}</div>}
    </div>
  )
}
