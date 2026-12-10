import { useState } from 'react'
import { Bar, BarChart, ResponsiveContainer, XAxis } from 'recharts'
import { Droplet, Dumbbell, Moon, Sun, SunMoon, Utensils, Zap } from 'lucide-react'
import {
  Badge,
  Button,
  Card,
  CardHeader,
  ConfirmDialog,
  EmptyState,
  IconButton,
  NumberStepper,
  ProgressBar,
  ProgressRing,
  QuickAction,
  SegmentedControl,
  Select,
  Sheet,
  Stat,
  Switch,
  TextField,
  useToast,
} from '@/components/ui'
import { useTheme, type ModePreference } from '@/theme/ThemeProvider'
import { BASE_TOKENS, SECTION_TOKENS, TOKEN_LABELS, tokenVar } from '@/theme/tokens'

const demoBars = ['l', 'm', 'm', 'g', 'v', 's', 'd'].map((d, i) => ({ d, v: [3, 7, 5, 8, 2, 6, 4][i] }))

/** Pagina interna per vedere tutti i componenti UI in chiaro e scuro. */
export default function UiShowcase() {
  const { settings, setMode, palette } = useTheme()
  const toast = useToast()
  const [period, setPeriod] = useState<'g' | 's' | 'm'>('s')
  const [count, setCount] = useState(3)
  const [sheet, setSheet] = useState(false)
  const [confirm, setConfirm] = useState(false)
  const [on, setOn] = useState(true)

  return (
    <div className="mx-auto max-w-6xl space-y-8 p-5 md:p-10">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <h1 className="text-5xl leading-[0.95] font-semibold tracking-tight md:text-7xl">
          Componenti
          <br />
          UrLife
        </h1>
        <SegmentedControl<ModePreference>
          ariaLabel="Modalità colore"
          value={settings.mode}
          onChange={setMode}
          options={[
            { value: 'light', label: <Sun className="size-4" /> },
            { value: 'dark', label: <Moon className="size-4" /> },
            { value: 'auto', label: <SunMoon className="size-4" /> },
          ]}
        />
      </header>

      <section className="grid gap-5 md:grid-cols-3">
        <Card variant="muted" className="md:col-span-2">
          <div className="flex items-start justify-between gap-4">
            <p className="text-xl leading-snug font-medium">
              Sei al 45% del tuo
              <br />
              obiettivo di oggi
            </p>
            <IconButton label="Azione rapida" variant="primary" size="lg">
              <Zap className="size-6 fill-current" />
            </IconButton>
          </div>
          <div className="mt-5 flex items-center gap-4 rounded-full bg-surface-muted">
            <ProgressBar value={0.45} height="lg" color="surface" className="bg-transparent" />
          </div>
          <div className="mt-2 text-right text-sm font-semibold">
            2.340<span className="text-muted">/8.000</span>
          </div>
        </Card>
        <Card variant="strong">
          <Stat label="Distanza" value="3,4" unit="km" />
          <p className="mt-6 text-sm opacity-70">Card scura in evidenza (stile "Distance").</p>
        </Card>
      </section>

      <section className="flex flex-wrap gap-3">
        <QuickAction icon={<Dumbbell className="size-5" />} label="Allenamento" />
        <QuickAction icon={<Utensils className="size-5" />} label="Pasto" />
        <QuickAction icon={<Droplet className="size-5" />} label="Spesa" />
        <QuickAction icon={<Moon className="size-5" />} label="Sonno" />
      </section>

      <section className="grid gap-5 md:grid-cols-3">
        <Card>
          <CardHeader title="Pulsanti" subtitle="Varianti e dimensioni" />
          <div className="flex flex-wrap gap-2">
            <Button>Primario</Button>
            <Button variant="secondary">Secondario</Button>
            <Button variant="ghost">Ghost</Button>
            <Button variant="strong">Scuro</Button>
            <Button variant="danger" size="sm">
              Elimina
            </Button>
            <Button disabled>Disattivato</Button>
          </div>
        </Card>
        <Card>
          <CardHeader title="Progresso" />
          <div className="space-y-3">
            <ProgressBar value={0.5} color="success" label="ok" />
            <ProgressBar value={0.85} color="warning" label="attenzione" />
            <ProgressBar value={1} color="danger" label="superato" />
          </div>
          <div className="mt-4 flex gap-4">
            <ProgressRing value={0.3} label="30%" />
            <ProgressRing value={0.7} color="sonno" label="70%">
              <span className="text-xs font-bold">70%</span>
            </ProgressRing>
            <ProgressRing value={1} color="danger" size={72} stroke={8} label="100%" />
          </div>
        </Card>
        <Card>
          <CardHeader title="Contatore e badge" />
          <NumberStepper label="Sigarette" value={count} onChange={setCount} />
          <div className="mt-4 flex flex-wrap gap-2">
            <Badge token="fitness">Fitness</Badge>
            <Badge token="money">Money</Badge>
            <Badge token="danger">In ritardo</Badge>
            <Badge color="#8E44AD">Categoria libera</Badge>
          </div>
          <Switch className="mt-3" label="Interruttore" checked={on} onChange={setOn} />
        </Card>
      </section>

      <section className="grid gap-5 md:grid-cols-2">
        <Card>
          <CardHeader
            title="Grafico (Recharts con token)"
            action={
              <SegmentedControl
                size="sm"
                value={period}
                onChange={setPeriod}
                options={[
                  { value: 'g', label: 'Giorno' },
                  { value: 's', label: 'Settimana' },
                  { value: 'm', label: 'Mese' },
                ]}
              />
            }
          />
          <div className="h-44">
            <ResponsiveContainer>
              <BarChart data={demoBars}>
                <XAxis dataKey="d" axisLine={false} tickLine={false} tick={{ fill: tokenVar('text-muted') }} />
                <Bar dataKey="v" radius={[8, 8, 8, 8]} fill={tokenVar('sonno')} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
        <Card>
          <CardHeader title="Campi" />
          <div className="grid gap-3">
            <TextField label="Descrizione" placeholder="Es. Monster" />
            <div className="grid grid-cols-2 gap-3">
              <TextField label="Importo" inputMode="decimal" placeholder="0,00" suffix="€" />
              <Select label="Categoria" defaultValue="cibo">
                <option value="cibo">Cibo</option>
                <option value="auto">Benzina/Auto</option>
              </Select>
            </div>
          </div>
        </Card>
      </section>

      <section className="grid gap-5 md:grid-cols-2">
        <Card>
          <CardHeader title="Finestre e notifiche" />
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" onClick={() => setSheet(true)}>
              Apri sheet
            </Button>
            <Button variant="secondary" onClick={() => setConfirm(true)}>
              Conferma
            </Button>
            <Button
              variant="secondary"
              onClick={() => toast.show('Spesa salvata', { kind: 'success', action: { label: 'Annulla', onClick: () => {} } })}
            >
              Toast
            </Button>
          </div>
        </Card>
        <Card padded={false}>
          <EmptyState
            icon={<Moon className="size-7" />}
            title="Nessuna notte registrata"
            description="Inserisci a che ora sei andato a letto e quando ti sei svegliato."
            actionLabel="Registra il sonno"
            onAction={() => {}}
          />
        </Card>
      </section>

      <section>
        <h2 className="mb-3 text-xl font-semibold">Token colore attivi</h2>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 md:grid-cols-7">
          {[...BASE_TOKENS, ...SECTION_TOKENS].map((t) => (
            <div key={t} className="rounded-2xl bg-surface p-2 text-xs shadow-soft">
              <div className="mb-2 h-10 rounded-xl border border-border" style={{ background: tokenVar(t) }} />
              <div className="font-semibold">{TOKEN_LABELS[t]}</div>
              <div className="text-muted">{palette[t]}</div>
            </div>
          ))}
        </div>
      </section>

      <Sheet
        open={sheet}
        onClose={() => setSheet(false)}
        title="Nuova spesa"
        footer={
          <Button block onClick={() => setSheet(false)}>
            Salva
          </Button>
        }
      >
        <div className="grid gap-3">
          <TextField label="Importo" inputMode="decimal" suffix="€" />
          <TextField label="Descrizione" />
        </div>
      </Sheet>
      <ConfirmDialog
        open={confirm}
        title="Eliminare la dipendenza?"
        message="Verranno eliminati anche tutti i dati registrati."
        confirmLabel="Elimina"
        danger
        onConfirm={() => setConfirm(false)}
        onCancel={() => setConfirm(false)}
      />
    </div>
  )
}
