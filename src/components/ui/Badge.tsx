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
      // il colore pieno su fondo tinto non arriva a 4,5:1 (giallo, arancio, blu): lo si mescola col
      // colore del testo (più scuro in chiaro, più chiaro in scuro)
      style={{
        color: `color-mix(in srgb, ${c} 55%, var(--ul-text))`,
        background: `color-mix(in srgb, ${c} 14%, transparent)`,
      }}
    >
      {children}
    </span>
  )
}
