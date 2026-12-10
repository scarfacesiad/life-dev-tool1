import { useState } from 'react'
import { AlertTriangle, CalendarDays, X } from 'lucide-react'
import { Button, Sheet, Switch, TextField, useToast } from '@/components/ui'
import type { SettingsMap } from '@/db/settings'
import type { DayKey } from '@/db/types'
import { cn } from '@/lib/cn'
import { formatDate } from '@/lib/dates'
import { formatNumber, parseDecimal } from '@/lib/numbers'
import { useToday } from '@/lib/useToday'
import { saveProfile } from './api'
import { ACTIVITY_LEVELS, computePlan, type Sex } from './calc'
import { DEFICIT_OPTIONS, formatKcal } from './format'

export function ProfileSheet({
  open,
  onClose,
  settings,
  weightKg,
}: {
  open: boolean
  onClose: () => void
  settings: SettingsMap['nutrition']
  weightKg: number | null
}) {
  return (
    <Sheet open={open} onClose={onClose} title="Profilo e fabbisogno" size="lg">
      {open && <Body settings={settings} weightKg={weightKg} onDone={onClose} />}
    </Sheet>
  )
}

const txt = (n: number | null, d = 1) => (n == null ? '' : formatNumber(n, d))

const chipClass =
  'min-h-11 rounded-2xl border border-border px-3 text-sm font-medium transition aria-pressed:border-accent aria-pressed:bg-accent/10 aria-pressed:text-text text-muted'

function Body({
  settings,
  weightKg,
  onDone,
}: {
  settings: SettingsMap['nutrition']
  weightKg: number | null
  onDone: () => void
}) {
  const today = useToday()
  const toast = useToast()
  const [sex, setSex] = useState<Sex | null>(settings.sex)
  const [age, setAge] = useState(txt(settings.age, 0))
  const [height, setHeight] = useState(txt(settings.heightCm, 0))
  const [weight, setWeight] = useState(txt(weightKg))
  const [activity, setActivity] = useState(settings.activityFactor)
  const [goalWeight, setGoalWeight] = useState(txt(settings.goalWeightKg))
  const [goalDate, setGoalDate] = useState<DayKey | null>(settings.goalDate)
  const [deficit, setDeficit] = useState(String(settings.deficitKcal))
  const [manualOn, setManualOn] = useState(settings.manualTargetKcal != null)
  const [manual, setManual] = useState(txt(settings.manualTargetKcal, 0))
  const [error, setError] = useState<string | null>(null)

  const num = (s: string) => {
    const n = parseDecimal(s)
    return n == null || n <= 0 ? null : n
  }
  const values = {
    sex,
    age: num(age) != null ? Math.round(num(age)!) : null,
    heightCm: num(height) != null ? Math.round(num(height)!) : null,
    weightKg: num(weight) != null ? Math.round(num(weight)! * 10) / 10 : null,
    activityFactor: activity,
    goalWeightKg: num(goalWeight) != null ? Math.round(num(goalWeight)! * 10) / 10 : null,
    goalDate,
    deficitKcal: Math.max(0, Math.round(parseDecimal(deficit) ?? 0)),
    manualTargetKcal: manualOn && num(manual) != null ? Math.round(num(manual)!) : null,
  }
  const preview = computePlan(values, today)

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    const { age: a, heightCm: h, weightKg: w, goalWeightKg: gw, deficitKcal: d } = values
    if (a != null && (a < 14 || a > 100)) return setError("L'età deve essere tra 14 e 100 anni.")
    if (h != null && (h < 120 || h > 230)) return setError("Controlla l'altezza (in cm, es. 178).")
    if (w != null && (w < 30 || w > 300)) return setError('Controlla il peso (in kg, es. 82,5).')
    if (gw != null && (gw < 30 || gw > 300)) return setError('Controlla il peso obiettivo.')
    if (d > 1500) return setError('Il deficit massimo impostabile è 1.500 kcal.')
    if (manualOn && (values.manualTargetKcal == null || values.manualTargetKcal < 800))
      return setError('Il target manuale deve essere di almeno 800 kcal.')
    await saveProfile(
      {
        sex: values.sex,
        age: a,
        heightCm: h,
        activityFactor: values.activityFactor,
        goalWeightKg: gw,
        goalDate: values.goalDate,
        deficitKcal: d,
        manualTargetKcal: values.manualTargetKcal,
      },
      w,
    )
    toast.show('Profilo salvato', { kind: 'success' })
    onDone()
  }

  const set = (fn: (v: string) => void) => (e: React.ChangeEvent<HTMLInputElement>) => {
    fn(e.target.value)
    setError(null)
  }

  return (
    <form onSubmit={submit} className="grid gap-5">
      <fieldset className="grid gap-1.5">
        <legend className="mb-1.5 text-sm font-medium text-muted">Sesso</legend>
        <div className="grid grid-cols-2 gap-2">
          {(
            [
              ['m', 'Uomo'],
              ['f', 'Donna'],
            ] as const
          ).map(([v, l]) => (
            <button
              key={v}
              type="button"
              aria-pressed={sex === v}
              onClick={() => setSex(v)}
              className={chipClass}
            >
              {l}
            </button>
          ))}
        </div>
      </fieldset>

      <div className="grid grid-cols-3 gap-3">
        <TextField
          label="Età"
          inputMode="numeric"
          placeholder="30"
          suffix="anni"
          value={age}
          onChange={set(setAge)}
        />
        <TextField
          label="Altezza"
          inputMode="numeric"
          placeholder="178"
          suffix="cm"
          value={height}
          onChange={set(setHeight)}
        />
        <TextField
          label="Peso attuale"
          inputMode="decimal"
          placeholder="82,5"
          suffix="kg"
          value={weight}
          onChange={set(setWeight)}
        />
      </div>

      <fieldset>
        <legend className="mb-1.5 text-sm font-medium text-muted">Livello di attività</legend>
        <div className="grid gap-1.5 sm:grid-cols-2">
          {ACTIVITY_LEVELS.map((a) => (
            <button
              key={a.factor}
              type="button"
              aria-pressed={activity === a.factor}
              onClick={() => setActivity(a.factor)}
              className={cn(chipClass, 'flex flex-col items-start justify-center py-2 text-left')}
            >
              <span className="font-semibold text-text">
                {a.label}{' '}
                <span className="font-normal text-muted">×{formatNumber(a.factor, 3)}</span>
              </span>
              <span className="text-xs">{a.hint}</span>
            </button>
          ))}
        </div>
      </fieldset>

      <div className="grid grid-cols-2 gap-3">
        <TextField
          label="Peso obiettivo"
          inputMode="decimal"
          placeholder="75"
          suffix="kg"
          value={goalWeight}
          onChange={set(setGoalWeight)}
        />
        <div className="flex flex-col gap-1.5">
          <span className="text-sm font-medium text-muted">Entro il (facoltativo)</span>
          <div className="flex items-center gap-1">
            <label className="relative flex min-h-11 flex-1 cursor-pointer items-center gap-2 rounded-2xl border border-border bg-surface px-4 text-sm">
              <CalendarDays className="size-4 text-muted" aria-hidden />
              {goalDate ? formatDate(goalDate) : <span className="text-muted/70">gg/mm/aaaa</span>}
              <input
                type="date"
                aria-label="Data obiettivo"
                min={today}
                value={goalDate ?? ''}
                onChange={(e) => setGoalDate(e.target.value || null)}
                className="absolute inset-0 cursor-pointer opacity-0"
              />
            </label>
            {goalDate && (
              <button
                type="button"
                aria-label="Togli la data obiettivo"
                onClick={() => setGoalDate(null)}
                className="flex size-11 items-center justify-center rounded-full text-muted hover:bg-surface-muted"
              >
                <X className="size-4" />
              </button>
            )}
          </div>
        </div>
      </div>

      <fieldset>
        <legend className="mb-1.5 text-sm font-medium text-muted">Deficit giornaliero</legend>
        <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
          {DEFICIT_OPTIONS.map((o) => (
            <button
              key={o.value}
              type="button"
              aria-pressed={Number(deficit) === o.value}
              onClick={() => setDeficit(String(o.value))}
              className={cn(chipClass, 'flex flex-col items-center justify-center py-1.5')}
            >
              <span className="font-semibold text-text">{o.value ? `−${o.value}` : '0'}</span>
              <span className="text-xs">{o.label}</span>
            </button>
          ))}
        </div>
        <TextField
          className="mt-2"
          label="Oppure un valore a mano"
          inputMode="numeric"
          suffix="kcal"
          value={deficit}
          onChange={set(setDeficit)}
          hint="Consigliato 400–500 kcal: circa mezzo chilo a settimana."
        />
      </fieldset>

      <div className="rounded-2xl bg-surface-muted px-4 py-2">
        <Switch checked={manualOn} onChange={setManualOn} label="Imposta il target a mano" />
        {manualOn && (
          <TextField
            className="pb-2"
            aria-label="Target manuale"
            inputMode="numeric"
            placeholder={preview ? String(preview.proposedTarget) : '2000'}
            suffix="kcal"
            value={manual}
            onChange={set(setManual)}
          />
        )}
      </div>

      <div className="rounded-2xl bg-surface p-4 shadow-soft">
        {preview ? (
          <>
            <div className="grid grid-cols-3 gap-2 text-center">
              <div>
                <div className="text-xs text-muted">Basale</div>
                <div className="font-bold tabular-nums">{formatNumber(preview.bmr, 0)}</div>
              </div>
              <div>
                <div className="text-xs text-muted">Fabbisogno</div>
                <div className="font-bold tabular-nums">{formatNumber(preview.tdee, 0)}</div>
              </div>
              <div>
                <div className="text-xs text-muted">Target</div>
                <div className="text-lg font-bold text-accent tabular-nums">
                  {formatKcal(preview.target)}
                </div>
              </div>
            </div>
            {preview.warnings.map((w) => (
              <p key={w.kind} className="mt-3 flex items-start gap-2 text-xs">
                <AlertTriangle className="mt-px size-3.5 shrink-0 text-warning" aria-hidden />
                {w.text}
              </p>
            ))}
          </>
        ) : (
          <p className="text-center text-sm text-muted">
            Inserisci sesso, età, altezza e peso per vedere il calcolo.
          </p>
        )}
      </div>

      {error && <p className="text-sm text-danger">{error}</p>}
      <Button type="submit" size="lg">
        Salva profilo
      </Button>
    </form>
  )
}
