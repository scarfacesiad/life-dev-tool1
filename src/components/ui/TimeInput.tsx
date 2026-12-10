import { useId, useState } from 'react'
import { cn } from '@/lib/cn'
import { normalizeTime } from '@/lib/time'
import { FieldWrapper } from './Field'

/**
 * Campo orario sempre in formato 24h (hh:mm), indipendente dalla lingua del dispositivo.
 * Accetta anche "930" → 09:30. `onChange` riceve solo valori validi (o "" se svuotato).
 */
export function TimeInput({
  value,
  onChange,
  label,
  hint,
  className,
  inputClassName,
  ariaLabel,
  placeholder = 'hh:mm',
  allowEmpty = true,
}: {
  value: string
  onChange: (value: string) => void
  label?: React.ReactNode
  hint?: React.ReactNode
  className?: string
  inputClassName?: string
  ariaLabel?: string
  placeholder?: string
  allowEmpty?: boolean
}) {
  const id = useId()
  const [text, setText] = useState(value)
  const [invalid, setInvalid] = useState(false)
  // Se il valore cambia dall'esterno, riallinea il testo (pattern "stato derivato dalle props").
  const [prevValue, setPrevValue] = useState(value)
  if (value !== prevValue) {
    setPrevValue(value)
    setText(value)
  }

  const commit = () => {
    if (!text.trim() && allowEmpty) {
      setInvalid(false)
      if (value !== '') onChange('')
      return
    }
    const n = normalizeTime(text)
    if (n) {
      setText(n)
      setInvalid(false)
      if (n !== value) onChange(n)
    } else {
      setInvalid(true)
    }
  }

  const input = (
    <input
      id={id}
      aria-label={ariaLabel}
      aria-invalid={invalid}
      inputMode="numeric"
      autoComplete="off"
      placeholder={placeholder}
      maxLength={5}
      value={text}
      onChange={(e) => {
        let v = e.target.value.replace(/[^\d:.]/g, '')
        // inserisce i due punti dopo due cifre mentre si scrive
        if (/^\d{3,4}$/.test(v) && Number(v.slice(0, 2)) <= 23) v = `${v.slice(0, 2)}:${v.slice(2)}`
        setText(v)
        setInvalid(false)
      }}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === 'Enter') commit()
      }}
      className={cn(
        'min-h-11 w-full rounded-2xl border border-border bg-surface px-4 py-2.5 font-semibold tabular-nums text-text outline-none transition placeholder:font-normal placeholder:text-muted/70 focus:border-accent focus:ring-2 focus:ring-accent/25',
        invalid && 'border-danger',
        inputClassName,
      )}
    />
  )

  if (!label) return <div className={className}>{input}</div>
  return (
    <FieldWrapper
      label={label}
      hint={hint}
      error={invalid ? 'Orario non valido (hh:mm)' : undefined}
      htmlFor={id}
      className={className}
    >
      {input}
    </FieldWrapper>
  )
}
