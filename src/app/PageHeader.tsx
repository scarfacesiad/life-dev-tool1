import { cn } from '@/lib/cn'

/** Titolo grande della pagina (stile "Let's start strong!"). */
export function PageHeader({
  title,
  subtitle,
  actions,
  className,
}: {
  title: React.ReactNode
  subtitle?: React.ReactNode
  actions?: React.ReactNode
  className?: string
}) {
  return (
    <header className={cn('mb-6 flex flex-wrap items-end gap-4 md:mb-8 md:pr-40', className)}>
      <div className="min-w-0 flex-1">
        <h1 className="text-4xl leading-[1.02] font-semibold tracking-tight md:text-6xl">{title}</h1>
        {subtitle && <p className="mt-2 text-base text-muted">{subtitle}</p>}
      </div>
      {actions && <div className="flex shrink-0 gap-2">{actions}</div>}
    </header>
  )
}
