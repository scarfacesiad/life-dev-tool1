import { AlertTriangle, CheckCircle2 } from 'lucide-react'
import { Card, CardHeader } from '@/components/ui'
import { formatRatio, type ContrastResult } from '@/theme/contrast'
import type { ColorMode, Palette } from '@/theme/tokens'

/** Controllo di leggibilità (WCAG) delle coppie testo/sfondo della palette in modifica. */
export function ContrastCard({
  results,
  palette,
  mode,
}: {
  results: ContrastResult[]
  palette: Palette
  mode: ColorMode
}) {
  const low = results.filter((r) => !r.ok)
  return (
    <Card>
      <CardHeader
        title="Leggibilità"
        subtitle={
          low.length === 0
            ? `Palette ${mode === 'dark' ? 'scura' : 'chiara'}: tutti i contrasti sono sufficienti.`
            : `Palette ${mode === 'dark' ? 'scura' : 'chiara'}: ${
                low.length === 1 ? '1 combinazione ha' : `${low.length} combinazioni hanno`
              } contrasto troppo basso.`
        }
      />
      <ul className="flex flex-col gap-1.5">
        {results.map((r) => (
          <li key={r.id} className="flex min-h-10 items-center gap-3 text-sm">
            <span
              className="flex size-8 shrink-0 items-center justify-center rounded-lg text-xs font-bold ring-1 ring-border"
              style={{ background: palette[r.bg], color: palette[r.fg] }}
              aria-hidden
            >
              Aa
            </span>
            <span className="min-w-0 flex-1 truncate">{r.label}</span>
            <span className="text-xs text-muted tabular-nums">{formatRatio(r.ratio)}</span>
            {r.ok ? (
              <CheckCircle2 className="size-4 shrink-0 text-success" aria-label="sufficiente" />
            ) : (
              <AlertTriangle
                className="size-4 shrink-0 text-warning"
                aria-label={`basso, minimo ${formatRatio(r.min)}`}
              />
            )}
          </li>
        ))}
      </ul>
      <p className="mt-3 text-xs text-muted">
        Minimo 4,5:1 per il testo normale, 3:1 per il testo secondario, i pulsanti e gli elementi
        grafici (WCAG AA).
      </p>
    </Card>
  )
}
