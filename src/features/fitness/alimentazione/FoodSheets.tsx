import { useState } from 'react'
import { Check, Pencil, Plus, Repeat, Search, Star, Trash2 } from 'lucide-react'
import { Button, IconButton, SegmentedControl, Sheet, TextField, useToast } from '@/components/ui'
import type { DayKey, Food, FoodBasis, FoodLog, MealSlot, MealTemplate } from '@/db/types'
import { cn } from '@/lib/cn'
import { formatNumber, parseDecimal } from '@/lib/numbers'
import {
  applyTemplate,
  deleteFood,
  deleteLogs,
  deleteTemplate,
  logFood,
  saveFoodAndLog,
  saveTemplate,
  toggleFavorite,
  updateLog,
  upsertFood,
  useFoods,
  useMealTemplates,
} from './api'
import { basisLabel, formatKcal, formatQuantity } from './format'
import {
  defaultQuantity,
  foodKey,
  MEAL_LABEL,
  MEALS,
  rescaleLog,
  scaleMacros,
  searchFoods,
  sumMacros,
} from './stats'

const MEAL_OPTIONS = MEALS.map((m) => ({ value: m, label: MEAL_LABEL[m] }))

const numText = (n: number | null | undefined, d = 1) => (n == null ? '' : formatNumber(n, d))
const optNum = (s: string) => {
  const n = parseDecimal(s)
  return n == null || n < 0 ? null : n
}

function MealPicker({ value, onChange }: { value: MealSlot; onChange: (m: MealSlot) => void }) {
  return (
    <SegmentedControl<MealSlot>
      size="sm"
      ariaLabel="Pasto"
      className="w-full overflow-x-auto"
      value={value}
      onChange={onChange}
      options={MEAL_OPTIONS}
    />
  )
}

// ---------- Aggiungi a un pasto ----------

type Mode = { kind: 'list' } | { kind: 'form'; food?: Food; name?: string }

export function AddFoodSheet({
  open,
  day,
  meal,
  onClose,
}: {
  open: boolean
  day: DayKey
  meal: MealSlot
  onClose: () => void
}) {
  return (
    <Sheet open={open} onClose={onClose} title="Aggiungi alimento">
      {open && <AddBody key={`${day}-${meal}`} day={day} initialMeal={meal} onDone={onClose} />}
    </Sheet>
  )
}

function AddBody({
  day,
  initialMeal,
  onDone,
}: {
  day: DayKey
  initialMeal: MealSlot
  onDone: () => void
}) {
  const toast = useToast()
  const foods = useFoods()
  const templates = useMealTemplates()
  const [meal, setMeal] = useState(initialMeal)
  const [query, setQuery] = useState('')
  const [mode, setMode] = useState<Mode>({ kind: 'list' })
  const [added, setAdded] = useState<string[]>([])

  if (mode.kind === 'form')
    return (
      <div className="grid gap-4">
        <MealPicker value={meal} onChange={setMeal} />
        <FoodForm
          food={mode.food}
          initialName={mode.name}
          log={{ day, meal }}
          onBack={() => setMode({ kind: 'list' })}
          onSaved={(name) => {
            toast.show(`${name} aggiunto a ${MEAL_LABEL[meal]}`, { kind: 'success' })
            onDone()
          }}
        />
      </div>
    )

  const results = searchFoods(foods, query)
  const exact = foods.some((f) => foodKey(f.name) === foodKey(query))
  const mealTemplates = query ? [] : templates.filter((t) => t.meal === meal)

  const quickAdd = async (f: Food) => {
    const q = defaultQuantity(f)
    const log = await logFood(f, day, meal, q)
    setAdded((a) => [...a, f.id])
    toast.show(
      `${f.name}: ${formatQuantity(q, log.unit, f.portionLabel)} · ${formatKcal(log.kcal)}`,
      {
        kind: 'success',
        action: { label: 'Annulla', onClick: () => deleteLogs([log]) },
      },
    )
  }

  const pickTemplate = async (t: MealTemplate) => {
    const undo = await applyTemplate(t, day, meal)
    toast.show(`Aggiunto a ${MEAL_LABEL[meal]}: ${t.name}`, {
      kind: 'success',
      action: { label: 'Annulla', onClick: undo },
    })
    onDone()
  }

  return (
    <div className="grid gap-4">
      <MealPicker value={meal} onChange={setMeal} />
      <TextField
        aria-label="Cerca tra gli alimenti salvati"
        placeholder={foods.length ? 'Cerca o scrivi un nuovo alimento' : 'Nome del nuovo alimento'}
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        suffix={<Search className="size-4" />}
      />

      {query.trim() && !exact && (
        <Button
          variant="secondary"
          icon={<Plus className="size-4" />}
          className="justify-start"
          onClick={() => setMode({ kind: 'form', name: query.trim() })}
        >
          <span className="truncate">Nuovo alimento “{query.trim()}”</span>
        </Button>
      )}

      {mealTemplates.length > 0 && (
        <section>
          <h3 className="mb-1.5 text-sm font-medium text-muted">Pasti ricorrenti</h3>
          <ul className="grid gap-1.5">
            {mealTemplates.map((t) => (
              <li key={t.id}>
                <button
                  type="button"
                  onClick={() => pickTemplate(t)}
                  className="flex min-h-12 w-full items-center gap-3 rounded-2xl bg-surface px-3 py-2 text-left shadow-soft transition active:scale-[0.99]"
                >
                  <Repeat className="size-5 shrink-0 text-fitness" aria-hidden />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold">{t.name}</span>
                    <span className="block truncate text-xs text-muted">
                      {t.items.map((i) => i.name).join(', ')}
                    </span>
                  </span>
                  <span className="shrink-0 text-sm font-semibold tabular-nums">
                    {formatKcal(sumMacros(t.items).kcal)}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section>
        {results.length > 0 && (
          <h3 className="mb-1.5 text-sm font-medium text-muted">
            {query ? 'Alimenti salvati' : 'I tuoi alimenti · tocca per aggiungere'}
          </h3>
        )}
        {foods.length === 0 && (
          <p className="rounded-2xl bg-surface-muted p-4 text-sm text-muted">
            Ogni alimento che inserisci viene salvato: la prossima volta lo riaggiungi con un tap.
          </p>
        )}
        {foods.length > 0 && results.length === 0 && (
          <p className="px-1 text-sm text-muted">Nessun alimento salvato con questo nome.</p>
        )}
        <ul className="grid gap-1.5">
          {results.slice(0, 40).map((f) => {
            const q = defaultQuantity(f)
            const kcal = scaleMacros(f, f.basis, q).kcal
            const done = added.includes(f.id)
            return (
              <li key={f.id} className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => quickAdd(f)}
                  aria-label={`Aggiungi ${f.name}, ${formatQuantity(q, f.basis === '100g' ? 'g' : 'portion', f.portionLabel)}, ${formatKcal(kcal)}`}
                  className="flex min-h-12 min-w-0 flex-1 items-center gap-3 rounded-2xl bg-surface px-3 py-2 text-left shadow-soft transition active:scale-[0.99]"
                >
                  <span
                    className={cn(
                      'flex size-8 shrink-0 items-center justify-center rounded-full',
                      done ? 'bg-success text-white' : 'bg-accent text-on-accent',
                    )}
                    aria-hidden
                  >
                    {done ? <Check className="size-4" /> : <Plus className="size-4" />}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-1 truncate text-sm font-semibold">
                      {f.favorite && (
                        <Star
                          className="size-3.5 shrink-0 fill-warning text-warning"
                          aria-label="Preferito"
                        />
                      )}
                      <span className="truncate">{f.name}</span>
                    </span>
                    <span className="block truncate text-xs text-muted">
                      {formatQuantity(q, f.basis === '100g' ? 'g' : 'portion', f.portionLabel)} ·{' '}
                      {formatNumber(f.kcal, 0)} kcal per {basisLabel(f.basis, f.portionLabel)}
                    </span>
                  </span>
                  <span className="shrink-0 text-sm font-semibold tabular-nums">
                    {formatKcal(kcal)}
                  </span>
                </button>
                <IconButton
                  label={`Scegli quantità: ${f.name}`}
                  variant="ghost"
                  onClick={() => setMode({ kind: 'form', food: f })}
                >
                  <Pencil className="size-4" />
                </IconButton>
              </li>
            )
          })}
        </ul>
      </section>

      <div className="flex gap-3 pt-1">
        <Button
          variant="secondary"
          icon={<Plus className="size-4" />}
          onClick={() => setMode({ kind: 'form', name: query.trim() || undefined })}
        >
          Nuovo alimento
        </Button>
        <Button className="flex-1" onClick={onDone}>
          {added.length ? `Fatto (${added.length})` : 'Fatto'}
        </Button>
      </div>
    </div>
  )
}

// ---------- Form alimento ----------

const QUICK_GRAMS = [50, 100, 150, 200]
const QUICK_PORTIONS = [0.5, 1, 1.5, 2]

function FoodForm({
  food,
  initialName,
  log,
  onBack,
  onSaved,
}: {
  food?: Food
  initialName?: string
  /** Se presente, l'alimento viene anche aggiunto al diario. */
  log?: { day: DayKey; meal: MealSlot }
  onBack?: () => void
  onSaved: (name: string) => void
}) {
  const [name, setName] = useState(food?.name ?? initialName ?? '')
  const [basis, setBasis] = useState<FoodBasis>(food?.basis ?? '100g')
  const [portionLabel, setPortionLabel] = useState(food?.portionLabel ?? '')
  const [kcal, setKcal] = useState(numText(food?.kcal, 0))
  const [protein, setProtein] = useState(numText(food?.protein))
  const [carbs, setCarbs] = useState(numText(food?.carbs))
  const [fat, setFat] = useState(numText(food?.fat))
  const [quantity, setQuantity] = useState(food ? formatNumber(defaultQuantity(food), 2) : '100')
  const [error, setError] = useState<string | null>(null)

  const per = {
    kcal: parseDecimal(kcal) ?? 0,
    protein: optNum(protein),
    carbs: optNum(carbs),
    fat: optNum(fat),
  }
  const q = parseDecimal(quantity)
  const preview = q && q > 0 ? scaleMacros(per, basis, q) : null

  const changeBasis = (b: FoodBasis) => {
    setBasis(b)
    // quantità di partenza sensata per la nuova base
    if (b === 'portion' && quantity === '100') setQuantity('1')
    if (b === '100g' && quantity === '1') setQuantity('100')
  }

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!name.trim()) return setError('Scrivi il nome dell’alimento.')
    const k = parseDecimal(kcal)
    if (k == null || k < 0 || k > 5000) return setError('Inserisci le kcal (es. 59).')
    if (log && (q == null || q <= 0 || q > (basis === '100g' ? 5000 : 50)))
      return setError(
        basis === '100g' ? 'Inserisci i grammi (es. 170).' : 'Inserisci le porzioni (es. 1 o 0,5).',
      )
    const input = {
      name,
      basis,
      portionLabel: basis === 'portion' ? portionLabel : '',
      per: { ...per, kcal: k },
    }
    if (log) await saveFoodAndLog(input, log.day, log.meal, q!)
    else await upsertFood(input, food)
    onSaved(name.trim())
  }

  const field = (label: string, value: string, set: (v: string) => void, placeholder: string) => (
    <TextField
      label={label}
      inputMode="decimal"
      placeholder={placeholder}
      value={value}
      suffix={label === 'Kcal' ? undefined : 'g'}
      onChange={(e) => {
        set(e.target.value)
        setError(null)
      }}
    />
  )

  return (
    <form onSubmit={submit} className="grid gap-4">
      <TextField
        label="Nome"
        autoFocus={!food && !initialName}
        placeholder="Yogurt greco"
        value={name}
        onChange={(e) => {
          setName(e.target.value)
          setError(null)
        }}
      />
      <div className="grid gap-1.5">
        <span className="text-sm font-medium text-muted">Valori nutrizionali</span>
        <SegmentedControl<FoodBasis>
          size="sm"
          ariaLabel="Base dei valori"
          className="w-fit"
          value={basis}
          onChange={changeBasis}
          options={[
            { value: '100g', label: 'Per 100 g' },
            { value: 'portion', label: 'Per porzione' },
          ]}
        />
      </div>
      {basis === 'portion' && (
        <TextField
          label="Nome della porzione (facoltativo)"
          placeholder="1 vasetto, 1 fetta…"
          value={portionLabel}
          onChange={(e) => setPortionLabel(e.target.value)}
        />
      )}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {field('Kcal', kcal, setKcal, '59')}
        {field('Proteine', protein, setProtein, '—')}
        {field('Carboidrati', carbs, setCarbs, '—')}
        {field('Grassi', fat, setFat, '—')}
      </div>

      {log && (
        <div className="grid gap-2">
          <TextField
            label={basis === '100g' ? 'Quantità mangiata' : 'Porzioni mangiate'}
            inputMode="decimal"
            value={quantity}
            suffix={basis === '100g' ? 'g' : 'porz.'}
            onChange={(e) => {
              setQuantity(e.target.value)
              setError(null)
            }}
          />
          <div className="flex flex-wrap gap-1.5">
            {(basis === '100g' ? QUICK_GRAMS : QUICK_PORTIONS).map((n) => (
              <button
                key={n}
                type="button"
                aria-pressed={q === n}
                onClick={() => setQuantity(formatNumber(n, 2))}
                className="min-h-9 rounded-full bg-surface-muted px-3.5 text-sm font-medium text-muted transition aria-pressed:bg-surface aria-pressed:text-text aria-pressed:shadow-soft"
              >
                {basis === '100g' ? `${n} g` : formatNumber(n, 1)}
              </button>
            ))}
          </div>
        </div>
      )}

      {log && (
        <div className="flex items-center justify-between rounded-2xl bg-surface px-4 py-3">
          <span className="text-sm text-muted">Totale</span>
          <span className="text-right">
            <span className="text-2xl font-bold tabular-nums">
              {preview ? formatKcal(preview.kcal) : '—'}
            </span>
            {preview &&
              (preview.protein != null || preview.carbs != null || preview.fat != null) && (
                <span className="block text-xs text-muted tabular-nums">
                  P {numText(preview.protein) || '—'} · C {numText(preview.carbs) || '—'} · G{' '}
                  {numText(preview.fat) || '—'} g
                </span>
              )}
          </span>
        </div>
      )}

      {error && <p className="text-sm text-danger">{error}</p>}
      <div className="flex gap-3">
        {onBack && (
          <Button variant="secondary" onClick={onBack}>
            Indietro
          </Button>
        )}
        <Button type="submit" size="lg" className="flex-1">
          {log ? `Aggiungi a ${MEAL_LABEL[log.meal]}` : 'Salva alimento'}
        </Button>
      </div>
    </form>
  )
}

// ---------- Voce del diario ----------

export function LogSheet({ log, onClose }: { log: FoodLog | null; onClose: () => void }) {
  return (
    <Sheet open={log !== null} onClose={onClose} title={log?.name}>
      {log && <LogBody key={log.id} log={log} onDone={onClose} />}
    </Sheet>
  )
}

function LogBody({ log, onDone }: { log: FoodLog; onDone: () => void }) {
  const toast = useToast()
  const [meal, setMeal] = useState(log.meal)
  const [quantity, setQuantity] = useState(formatNumber(log.quantity, 2))
  const [error, setError] = useState<string | null>(null)
  const q = parseDecimal(quantity)
  const preview = q && q > 0 ? rescaleLog(log, q) : null

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (q == null || q <= 0) return setError('Inserisci una quantità maggiore di zero.')
    await updateLog(log, { quantity: q, meal })
    onDone()
  }

  const remove = async () => {
    const undo = await deleteLogs([log])
    toast.show(`${log.name} tolto dal diario`, { action: { label: 'Annulla', onClick: undo } })
    onDone()
  }

  return (
    <form onSubmit={submit} className="grid gap-4">
      <MealPicker value={meal} onChange={setMeal} />
      <TextField
        label={log.unit === 'g' ? 'Quantità' : 'Porzioni'}
        inputMode="decimal"
        value={quantity}
        suffix={log.unit === 'g' ? 'g' : 'porz.'}
        onChange={(e) => {
          setQuantity(e.target.value)
          setError(null)
        }}
      />
      <div className="flex items-center justify-between rounded-2xl bg-surface px-4 py-3">
        <span className="text-sm text-muted">Totale</span>
        <span className="text-right">
          <span className="text-2xl font-bold tabular-nums">
            {preview ? formatKcal(preview.kcal) : '—'}
          </span>
          {preview && (
            <span className="block text-xs text-muted tabular-nums">
              P {numText(preview.protein) || '—'} · C {numText(preview.carbs) || '—'} · G{' '}
              {numText(preview.fat) || '—'} g
            </span>
          )}
        </span>
      </div>
      {error && <p className="text-sm text-danger">{error}</p>}
      <div className="flex gap-3">
        <Button variant="secondary" icon={<Trash2 className="size-4" />} onClick={remove}>
          Elimina
        </Button>
        <Button type="submit" size="lg" className="flex-1">
          Salva
        </Button>
      </div>
    </form>
  )
}

// ---------- Alimenti salvati e pasti ricorrenti ----------

export function FoodsSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Sheet open={open} onClose={onClose} title="Alimenti salvati">
      {open && <FoodsBody />}
    </Sheet>
  )
}

function FoodsBody() {
  const toast = useToast()
  const foods = useFoods()
  const templates = useMealTemplates()
  const [query, setQuery] = useState('')
  const [editing, setEditing] = useState<Food | 'new' | null>(null)

  if (editing)
    return (
      <FoodForm
        food={editing === 'new' ? undefined : editing}
        onBack={() => setEditing(null)}
        onSaved={(name) => {
          toast.show(`${name} salvato`, { kind: 'success' })
          setEditing(null)
        }}
      />
    )

  const results = searchFoods(foods, query)
  const remove = async (f: Food) => {
    const undo = await deleteFood(f)
    toast.show(`${f.name} eliminato (il diario resta com'è)`, {
      action: { label: 'Annulla', onClick: undo },
    })
  }
  const removeTemplate = async (t: MealTemplate) => {
    const undo = await deleteTemplate(t)
    toast.show(`${t.name} eliminato`, { action: { label: 'Annulla', onClick: undo } })
  }

  return (
    <div className="grid gap-4">
      {templates.length > 0 && (
        <section>
          <h3 className="mb-1.5 text-sm font-medium text-muted">Pasti ricorrenti</h3>
          <ul className="grid gap-1.5">
            {templates.map((t) => (
              <li
                key={t.id}
                className="flex items-center gap-2 rounded-2xl bg-surface px-3 py-2 shadow-soft"
              >
                <Repeat className="size-5 shrink-0 text-fitness" aria-hidden />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold">{t.name}</span>
                  <span className="block truncate text-xs text-muted">
                    {MEAL_LABEL[t.meal]} · {formatKcal(sumMacros(t.items).kcal)} ·{' '}
                    {t.items.map((i) => i.name).join(', ')}
                  </span>
                </span>
                <IconButton
                  label={`Elimina ${t.name}`}
                  variant="ghost"
                  onClick={() => removeTemplate(t)}
                >
                  <Trash2 className="size-4" />
                </IconButton>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="grid gap-2">
        <h3 className="text-sm font-medium text-muted">
          Alimenti {foods.length > 0 && `(${foods.length})`}
        </h3>
        {foods.length > 5 && (
          <TextField
            aria-label="Cerca alimento"
            placeholder="Cerca"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            suffix={<Search className="size-4" />}
          />
        )}
        {foods.length === 0 && (
          <p className="rounded-2xl bg-surface-muted p-4 text-sm text-muted">
            Nessun alimento salvato: si salvano da soli quando li aggiungi a un pasto.
          </p>
        )}
        <ul className="grid gap-1.5">
          {results.map((f) => (
            <li
              key={f.id}
              className="flex items-center gap-1 rounded-2xl bg-surface py-1 pr-1 pl-1 shadow-soft"
            >
              <IconButton
                label={
                  f.favorite ? `Togli dai preferiti: ${f.name}` : `Aggiungi ai preferiti: ${f.name}`
                }
                variant="ghost"
                aria-pressed={f.favorite}
                onClick={() => toggleFavorite(f)}
              >
                <Star
                  className={cn('size-5', f.favorite ? 'fill-warning text-warning' : 'text-muted')}
                />
              </IconButton>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold">{f.name}</span>
                <span className="block truncate text-xs text-muted">
                  {formatNumber(f.kcal, 0)} kcal per {basisLabel(f.basis, f.portionLabel)}
                  {f.useCount > 0 &&
                    ` · usato ${f.useCount} ${f.useCount === 1 ? 'volta' : 'volte'}`}
                </span>
              </span>
              <IconButton
                label={`Modifica ${f.name}`}
                variant="ghost"
                onClick={() => setEditing(f)}
              >
                <Pencil className="size-4" />
              </IconButton>
              <IconButton label={`Elimina ${f.name}`} variant="ghost" onClick={() => remove(f)}>
                <Trash2 className="size-4" />
              </IconButton>
            </li>
          ))}
        </ul>
        <Button
          variant="secondary"
          icon={<Plus className="size-4" />}
          onClick={() => setEditing('new')}
        >
          Nuovo alimento
        </Button>
      </section>
    </div>
  )
}

export function TemplateSheet({
  target,
  onClose,
}: {
  target: { meal: MealSlot; logs: FoodLog[] } | null
  onClose: () => void
}) {
  return (
    <Sheet open={target !== null} onClose={onClose} title="Salva come pasto ricorrente" size="sm">
      {target && <TemplateBody key={target.meal} {...target} onDone={onClose} />}
    </Sheet>
  )
}

function TemplateBody({
  meal,
  logs,
  onDone,
}: {
  meal: MealSlot
  logs: FoodLog[]
  onDone: () => void
}) {
  const toast = useToast()
  const [name, setName] = useState(`${MEAL_LABEL[meal]} solita`)
  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!name.trim()) return
    await saveTemplate(name, meal, logs)
    toast.show(`“${name.trim()}” salvato: lo trovi aggiungendo a ${MEAL_LABEL[meal]}`, {
      kind: 'success',
    })
    onDone()
  }
  return (
    <form onSubmit={submit} className="grid gap-4">
      <TextField label="Nome" autoFocus value={name} onChange={(e) => setName(e.target.value)} />
      <p className="text-sm text-muted">
        {logs.map((l) => l.name).join(', ')} · {formatKcal(sumMacros(logs).kcal)}
      </p>
      <Button type="submit" size="lg">
        Salva
      </Button>
    </form>
  )
}
