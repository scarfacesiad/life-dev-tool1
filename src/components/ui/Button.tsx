import { forwardRef } from 'react'
import { cn } from '@/lib/cn'

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'strong' | 'light'
export type ButtonSize = 'sm' | 'md' | 'lg'

const variantClass: Record<ButtonVariant, string> = {
  primary: 'bg-accent text-on-accent shadow-glow hover:brightness-105',
  secondary: 'bg-surface-muted text-text hover:brightness-95',
  ghost: 'bg-transparent text-text hover:bg-surface-muted',
  danger: 'bg-danger text-white hover:brightness-105',
  strong: 'bg-surface-strong text-on-strong hover:brightness-110',
  light: 'bg-surface text-text shadow-soft hover:brightness-97',
}

const sizeClass: Record<ButtonSize, string> = {
  sm: 'min-h-9 px-3.5 text-sm',
  md: 'min-h-11 px-5 text-sm',
  lg: 'min-h-13 px-6 text-base',
}

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant
  size?: ButtonSize
  icon?: React.ReactNode
  block?: boolean
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = 'primary', size = 'md', icon, block, className, children, type = 'button', ...rest },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      className={cn(
        'touch-target inline-flex items-center justify-center gap-2 rounded-full font-semibold whitespace-nowrap transition select-none active:scale-[0.97] disabled:pointer-events-none disabled:opacity-40',
        variantClass[variant],
        sizeClass[size],
        block && 'w-full',
        className,
      )}
      {...rest}
    >
      {icon}
      {children}
    </button>
  )
})

export interface IconButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  label: string
  variant?: ButtonVariant
  size?: 'sm' | 'md' | 'lg'
}

const iconSize = { sm: 'size-9', md: 'size-11', lg: 'size-14' }

/** Pulsante tondo (es. il "fulmine" arancio con alone dello Screen 1). */
export const IconButton = forwardRef<HTMLButtonElement, IconButtonProps>(function IconButton(
  { label, variant = 'secondary', size = 'md', className, children, type = 'button', ...rest },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      aria-label={label}
      title={label}
      className={cn(
        'touch-target inline-flex shrink-0 items-center justify-center rounded-full transition select-none active:scale-95 disabled:pointer-events-none disabled:opacity-40',
        variantClass[variant],
        iconSize[size],
        className,
      )}
      {...rest}
    >
      {children}
    </button>
  )
})

/** Pillola di azione rapida: cerchio bianco con icona + etichetta (Workout/Meal/…). */
export function QuickAction({
  icon,
  label,
  onClick,
  className,
}: {
  icon: React.ReactNode
  label: string
  onClick?: () => void
  className?: string
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        'flex min-w-20 flex-col items-center gap-2 rounded-full bg-surface-muted px-2 pt-2 pb-4 transition active:scale-95',
        className,
      )}
    >
      <span className="flex size-14 items-center justify-center rounded-full bg-surface text-text shadow-soft">
        {icon}
      </span>
      <span className="text-xs font-medium text-muted">{label}</span>
    </button>
  )
}
