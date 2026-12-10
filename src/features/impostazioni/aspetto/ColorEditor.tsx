import { useState } from 'react'
import { AlertTriangle, ChevronDown, RotateCcw } from 'lucide-react'
import { Card, CardHeader, IconButton, SegmentedControl } from '@/components/ui'
import { cn } from '@/lib/cn'
import { normalizeHex, type ContrastResult } from '@/theme/contrast'
import {
  BASE_TOKENS,
  HORIZON_TOKENS,
  SECTION_TOKENS,
  SERIES_TOKENS,
  TOKEN_LABELS,
  type ColorMode,
  type Palette,
  type Token,
} from '@/theme/tokens'

const GROUPS: { id: string; title: string; hint?: string; tokens: readonly Token[] }[] = [
  {
    id: 'base',
    title: 'Sfondi e testo',
    tokens: BASE_TOKENS.filter(
      (t) => !['accent', 'on-accent', 'success', 'warning', 'danger'].includes(t),
    ),
  },
  {
    id: 'accent',
    title: 'Colore principale e stati',
    hint: 'Pulsanti, anelli, barre; verde, giallo e rosso dei limiti.',
    tokens: ['accent', 'on-accent', 'success', 'warning', 'danger'],
  },
  {
    id: 'sections',
    title: 'Sezioni',
    hint: 'Icone, grafici e intestazioni di ogni sezione.',
    tokens: SECTION_TOKENS,
  },
  { id: 'horizons', title: 'Orizzonti degli obiettivi', tokens: HORIZON_TOKENS },
  {
    id: 'series',
    title: 'Grafici con più linee',
    hint: 'Domande del check-in (in ordine) e macronutrienti.',
    tokens: SERIES_TOKENS,
  },
]

const MODE_OPTIONS: { value: ColorMode; label: string }[] = [
  { value: 'light', label: 'Palette chiara' },
  { value: 'dark', label: 'Palette scura' },
]

/** Editor di tutti i colori della palette in modifica (chiara o scura). */
export function ColorEditor({
  editMode,
  onEditMode,
  palette,
  modified,
  contrast,
  onChange,
  onReset,
}: {
  editMode: ColorMode
  onEditMode: (m: ColorMode) => void
  palette: Palette
  modified: Set<Token>
  contrast: ContrastResult[]
  onChange: (token: Token, value: string) => void
  onReset: (token: Token) => void
}) {
  const [open, setOpen] = useState<Set<string>>(() => new Set(['base', 'accent']))
  const lowTokens = new Set(contrast.filter((c) => !c.ok).flatMap((c) => [c.fg, c.bg]))

  const toggle = (id: string) =>
    setOpen((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })

  return (
    <Card>
      <CardHeader
        title="Colori"
        subtitle="Ogni modalità ha la sua palette. Le modifiche si vedono subito e restano salvate."
      />
      <SegmentedControl
        ariaLabel="Palette da modificare"
        className="mb-3 w-full"
        value={editMode}
        onChange={onEditMode}
        options={MODE_OPTIONS}
      />
      <div className="divide-y divide-border">
        {GROUPS.map((g) => {
          const isOpen = open.has(g.id)
          const changed = g.tokens.filter((t) => modified.has(t)).length
          const low = g.tokens.some((t) => lowTokens.has(t))
          return (
            <section key={g.id}>
              <button
                type="button"
                aria-expanded={isOpen}
                onClick={() => toggle(g.id)}
                className="flex min-h-13 w-full items-center gap-3 py-2 text-left"
              >
                <span className="flex -space-x-1.5" aria-hidden>
                  {g.tokens.slice(0, 5).map((t) => (
                    <span
                      key={t}
                      className="size-5 rounded-full ring-2 ring-surface"
                      style={{ background: palette[t] }}
                    />
                  ))}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-semibold">{g.title}</span>
                  {changed > 0 && (
                    <span className="block text-xs text-muted">
                      {changed === 1 ? '1 colore modificato' : `${changed} colori modificati`}
                    </span>
                  )}
                </span>
                {low && (
                  <AlertTriangle className="size-4 text-warning" aria-label="Contrasto basso" />
                )}
                <ChevronDown
                  className={cn('size-5 text-muted transition', isOpen && 'rotate-180')}
                  aria-hidden
                />
              </button>
              {isOpen && (
                <div className="pb-3">
                  {g.hint && <p className="mb-2 text-xs text-muted">{g.hint}</p>}
                  {g.tokens.map((t) => (
                    <ColorRow
                      key={t}
                      token={t}
                      value={palette[t]}
                      modified={modified.has(t)}
                      lowContrast={lowTokens.has(t)}
                      onChange={(v) => onChange(t, v)}
                      onReset={() => onReset(t)}
                    />
                  ))}
                </div>
              )}
            </section>
          )
        })}
      </div>
    </Card>
  )
}

function ColorRow({
  token,
  value,
  modified,
  lowContrast,
  onChange,
  onReset,
}: {
  token: Token
  value: string
  modified: boolean
  lowContrast: boolean
  onChange: (v: string) => void
  onReset: () => void
}) {
  const label = TOKEN_LABELS[token]
  return (
    <div className="flex min-h-12 items-center gap-3">
      <label
        className="relative size-10 shrink-0 cursor-pointer rounded-full shadow-sm ring-1 ring-border transition active:scale-95"
        style={{ background: value }}
        title="Scegli il colore"
      >
        <input
          type="color"
          value={value.toLowerCase()}
          onChange={(e) => onChange(e.target.value)}
          className="absolute inset-0 size-full cursor-pointer opacity-0"
          aria-label={`${label}: scegli il colore`}
        />
      </label>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-1.5 truncate text-sm">
          {label}
          {lowContrast && (
            <AlertTriangle
              className="size-3.5 shrink-0 text-warning"
              aria-label="contrasto basso"
            />
          )}
        </div>
        {modified && <div className="text-xs text-muted">Modificato</div>}
      </div>
      <HexInput value={value} label={label} onCommit={onChange} />
      <IconButton
        label={`Ripristina ${label}`}
        size="sm"
        variant="ghost"
        onClick={onReset}
        className={cn(!modified && 'invisible')}
      >
        <RotateCcw className="size-4" />
      </IconButton>
    </div>
  )
}

/** Campo esadecimale: applica il colore quando è valido (mentre scrivi, a 6 cifre) o all'uscita. */
function HexInput({
  value,
  label,
  onCommit,
}: {
  value: string
  label: string
  onCommit: (v: string) => void
}) {
  const [draft, setDraft] = useState(value)
  const [shown, setShown] = useState(value)
  const [focused, setFocused] = useState(false)
  // il colore cambiato da fuori (color picker, ripristino, tema) aggiorna il campo
  if (value !== shown) {
    setShown(value)
    if (!focused) setDraft(value)
  }
  const valid = normalizeHex(draft) != null
  return (
    <input
      value={draft}
      aria-label={`${label}: codice colore`}
      aria-invalid={!valid}
      spellCheck={false}
      autoCapitalize="characters"
      maxLength={7}
      onChange={(e) => {
        const v = e.target.value
        setDraft(v)
        const hex = /^#?[0-9a-f]{6}$/i.test(v.trim()) ? normalizeHex(v) : null
        if (hex && hex !== value) onCommit(hex)
      }}
      onFocus={() => setFocused(true)}
      onBlur={() => {
        setFocused(false)
        const hex = normalizeHex(draft)
        if (hex && hex !== value) onCommit(hex)
        else setDraft(value)
      }}
      onKeyDown={(e) => {
        if (e.key === 'Enter') (e.target as HTMLInputElement).blur()
        if (e.key === 'Escape') setDraft(value)
      }}
      className={cn(
        'min-h-10 w-[5.75rem] rounded-xl border bg-surface px-2.5 font-mono text-sm uppercase outline-none focus:ring-2 focus:ring-accent/25',
        valid ? 'border-border focus:border-accent' : 'border-danger',
      )}
    />
  )
}
