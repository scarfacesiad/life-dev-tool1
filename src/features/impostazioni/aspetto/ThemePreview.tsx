import { Dumbbell, Moon, Target, Wallet, Zap } from 'lucide-react'
import { Badge, Button, Card, ProgressBar, ProgressRing } from '@/components/ui'
import { cn } from '@/lib/cn'
import type { ColorMode, Palette, Token } from '@/theme/tokens'
import { tokenVar } from '@/theme/tokens'
import { paletteStyle } from './paletteStyle'

const SECTIONS: { token: Token; label: string; icon: typeof Zap }[] = [
  { token: 'fitness', label: 'Fitness', icon: Dumbbell },
  { token: 'money', label: 'Money', icon: Wallet },
  { token: 'sonno', label: 'Sonno', icon: Moon },
  { token: 'obiettivi', label: 'Obiettivi', icon: Target },
]

const BARS = [0.55, 0.8, 0.4, 0.95, 0.7]

/**
 * Anteprima dal vivo: un pezzo d'app disegnato con i componenti veri, con la
 * palette in modifica applicata solo a questo riquadro (variabili CSS locali).
 */
export function ThemePreview({
  palette,
  mode,
  className,
}: {
  palette: Palette
  mode: ColorMode
  className?: string
}) {
  return (
    <div
      className={cn(
        mode === 'dark' && 'dark',
        'overflow-hidden rounded-card bg-bg p-3 text-text',
        className,
      )}
      style={{ ...paletteStyle(palette), colorScheme: mode }}
      aria-label={`Anteprima palette ${mode === 'dark' ? 'scura' : 'chiara'}`}
      role="img"
    >
      <div className="flex gap-3" aria-hidden inert>
        {/* sidebar */}
        <div className="flex w-14 shrink-0 flex-col items-center gap-2 rounded-[1.25rem] bg-surface-strong py-3">
          <span className="mb-1 text-[10px] font-bold text-on-strong">UrLife</span>
          {SECTIONS.map(({ token, icon: Icon }, i) => (
            <span
              key={token}
              className={cn(
                'flex size-8 items-center justify-center rounded-full',
                i === 0 ? 'bg-white' : 'bg-white/90',
              )}
            >
              <Icon className="size-4" style={{ color: tokenVar(token) }} />
            </span>
          ))}
        </div>

        <div className="flex min-w-0 flex-1 flex-col gap-3">
          <div className="text-xl leading-tight font-semibold tracking-tight">Ciao, oggi!</div>

          <Card className="p-3.5">
            <div className="flex items-center gap-3">
              <ProgressRing value={0.68} size={46} stroke={5}>
                <span className="text-[11px] font-bold">68%</span>
              </ProgressRing>
              <div className="min-w-0 flex-1">
                <div className="truncate text-sm font-semibold">To-do di oggi</div>
                <div className="truncate text-xs text-muted">5 su 8 completate</div>
              </div>
              <span className="flex size-9 items-center justify-center rounded-full bg-accent text-on-accent shadow-glow">
                <Zap className="size-4" />
              </span>
            </div>
            <ProgressBar value={0.68} className="mt-3" height="sm" />
            <div className="mt-3 flex flex-wrap gap-1.5">
              <Badge token="success">Sotto il limite</Badge>
              <Badge token="warning">80%</Badge>
              <Badge token="danger">Superato</Badge>
            </div>
          </Card>

          <div className="grid grid-cols-2 gap-3">
            <Card variant="muted" className="p-3">
              <div className="text-xs text-muted">Grafico</div>
              <div className="mt-2 flex h-14 items-end gap-1.5 border-b border-border">
                {BARS.map((h, i) => (
                  <span
                    key={i}
                    className="flex-1 rounded-t"
                    style={{
                      height: `${h * 100}%`,
                      background: tokenVar(`series-${i + 1}` as Token),
                    }}
                  />
                ))}
              </div>
            </Card>
            <Card variant="strong" className="p-3">
              <div className="text-xs opacity-70">Sonno</div>
              <div className="mt-1 text-2xl leading-none font-bold">7h 40</div>
              <div className="mt-2 flex gap-1">
                {(['horizon-short', 'horizon-medium', 'horizon-long'] as Token[]).map((t) => (
                  <span
                    key={t}
                    className="h-1.5 flex-1 rounded-full"
                    style={{ background: tokenVar(t) }}
                  />
                ))}
              </div>
            </Card>
          </div>

          <div className="flex flex-wrap gap-2">
            <Button size="sm">Salva</Button>
            <Button size="sm" variant="secondary">
              Annulla
            </Button>
          </div>
        </div>
      </div>
    </div>
  )
}
