import { Moon, Sun, SunMoon } from 'lucide-react'
import { SegmentedControl } from '@/components/ui'
import { useTheme, type ModePreference } from '@/theme/ThemeProvider'
import { cn } from '@/lib/cn'

/** Toggle rapido Chiaro / Scuro / Automatico. */
export function ThemeToggle({
  className,
  onDark,
  compact,
}: {
  className?: string
  onDark?: boolean
  /** Solo icone (sidebar). */
  compact?: boolean
}) {
  const { settings, setMode } = useTheme()
  return (
    <SegmentedControl<ModePreference>
      ariaLabel="Modalità colore"
      className={cn('w-full', onDark && 'bg-white/10 [&_[aria-selected=false]]:text-on-strong/60', className)}
      size="sm"
      value={settings.mode}
      onChange={setMode}
      options={[
        { value: 'light', label: <span className="flex items-center justify-center gap-1.5"><Sun className="size-4" aria-hidden />{compact ? <span className="sr-only">Chiaro</span> : 'Chiaro'}</span> },
        { value: 'dark', label: <span className="flex items-center justify-center gap-1.5"><Moon className="size-4" aria-hidden />{compact ? <span className="sr-only">Scuro</span> : 'Scuro'}</span> },
        { value: 'auto', label: <span className="flex items-center justify-center gap-1.5" title="Segue il sistema"><SunMoon className="size-4" aria-hidden />{compact ? <span className="sr-only">Auto</span> : 'Auto'}</span> },
      ]}
    />
  )
}
