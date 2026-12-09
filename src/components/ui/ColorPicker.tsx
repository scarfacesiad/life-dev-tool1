import { Check } from 'lucide-react'
import { cn } from '@/lib/cn'
import { SWATCHES } from '@/lib/swatches'

/** Scelta colore: campioni rapidi + selettore libero. */
export function ColorPicker({
  value,
  onChange,
  label = 'Colore',
}: {
  value: string
  onChange: (color: string) => void
  label?: string
}) {
  const custom = !SWATCHES.includes(value.toUpperCase())
  return (
    <fieldset>
      <legend className="mb-1.5 text-sm font-medium text-muted">{label}</legend>
      <div className="flex flex-wrap gap-2">
        {SWATCHES.map((c) => (
          <button
            key={c}
            type="button"
            aria-label={c}
            aria-pressed={value.toUpperCase() === c}
            onClick={() => onChange(c)}
            className="flex size-9 items-center justify-center rounded-full ring-offset-2 ring-offset-bg transition active:scale-90 aria-pressed:ring-2 aria-pressed:ring-text"
            style={{ background: c }}
          >
            {value.toUpperCase() === c && <Check className="size-4 text-white" />}
          </button>
        ))}
        <label
          className={cn(
            'relative flex size-9 cursor-pointer items-center justify-center overflow-hidden rounded-full border border-dashed border-border text-xs text-muted',
            custom && 'ring-2 ring-text ring-offset-2 ring-offset-bg',
          )}
          style={custom ? { background: value } : undefined}
          title="Colore personalizzato"
        >
          {!custom && '+'}
          <input
            type="color"
            value={value}
            onChange={(e) => onChange(e.target.value.toUpperCase())}
            className="absolute inset-0 cursor-pointer opacity-0"
            aria-label="Colore personalizzato"
          />
        </label>
      </div>
    </fieldset>
  )
}
