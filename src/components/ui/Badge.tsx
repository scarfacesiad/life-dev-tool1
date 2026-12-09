import { cn } from '@/lib/cn'
import { tokenVar, type Token } from '@/theme/tokens'

/** Etichetta piccola colorata. `color` è un token oppure un colore libero (categorie utente). */
export function Badge({
  children,
  color,
  token,
  className,
}: {
  children: React.ReactNode
  color?: string
  token?: Token
  className?: string
}) {
  const c = token ? tokenVar(token) : (color ?? tokenVar('text-muted'))
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold',
        className,
      )}
      style={{ color: c, background: `color-mix(in srgb, ${c} 14%, transparent)` }}
    >
      {children}
    </span>
  )
}
