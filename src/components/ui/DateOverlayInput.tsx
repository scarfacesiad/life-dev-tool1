import type { InputHTMLAttributes, KeyboardEvent, MouseEvent } from 'react'
import { cn } from '@/lib/cn'

/** Apre il calendario del browser, dove si può (Chrome 99+, Safari 16+, Firefox 101+). */
function openDatePicker(input: HTMLInputElement) {
  if (typeof input.showPicker !== 'function') return
  try {
    input.showPicker()
  } catch {
    // già aperto, campo disattivato o senza un gesto dell'utente: resta il comportamento nativo
  }
}

/**
 * Campo data nativo invisibile, steso sopra un pulsante (chip "Scegli data", "Altra data"…).
 * Su PC Chrome apre il calendario solo cliccando la sua piccola icona, che qui non si vede: per
 * questo al clic (e con Invio/spazio) il calendario si apre esplicitamente. Sul telefono il tocco
 * lo apre già da solo.
 */
export function DateOverlayInput({
  className,
  onClick,
  onKeyDown,
  ...props
}: Omit<InputHTMLAttributes<HTMLInputElement>, 'type'>) {
  return (
    <input
      type="date"
      {...props}
      onClick={(e: MouseEvent<HTMLInputElement>) => {
        onClick?.(e)
        if (!e.defaultPrevented) openDatePicker(e.currentTarget)
      }}
      onKeyDown={(e: KeyboardEvent<HTMLInputElement>) => {
        onKeyDown?.(e)
        if (!e.defaultPrevented && (e.key === 'Enter' || e.key === ' ')) {
          e.preventDefault()
          openDatePicker(e.currentTarget)
        }
      }}
      className={cn('absolute inset-0 size-full cursor-pointer opacity-0', className)}
    />
  )
}
