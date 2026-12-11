import { useState } from 'react'
import {
  Cloud,
  CloudAlert,
  CloudOff,
  Eye,
  EyeOff,
  KeyRound,
  LogOut,
  RefreshCw,
  ShieldCheck,
  UserRound,
} from 'lucide-react'
import {
  Badge,
  Button,
  Card,
  CardHeader,
  SegmentedControl,
  TextField,
  useToast,
} from '@/components/ui'
import { formatDateTime } from '@/features/impostazioni/dati/format'
import { cn } from '@/lib/cn'
import { auth, useAuth, type AuthResult } from '@/sync/auth'
import { syncNow, useSyncStatus } from '@/sync/manager'
import { AccountChoice } from './AccountChoice'
import { SYNC_PHASE as PHASE } from './syncPhase'
import { MIN_PASSWORD } from '@/sync/authErrors'

function SectionIcon({ children, token }: { children: React.ReactNode; token: string }) {
  return (
    <span
      className="flex size-10 items-center justify-center rounded-full"
      style={{
        background: `color-mix(in srgb, var(--ul-${token}) 15%, transparent)`,
        color: `var(--ul-${token})`,
      }}
    >
      {children}
    </span>
  )
}

export function AccountTab() {
  const state = useAuth()
  const sync = useSyncStatus()
  return (
    <div className="grid grid-cols-1 gap-4 md:gap-5 lg:grid-cols-2 lg:items-start">
      {state.status === 'unconfigured' ? (
        <NotConfiguredCard />
      ) : state.recovery && state.status === 'signedIn' ? (
        <NewPasswordCard />
      ) : state.status === 'signedIn' && sync.phase === 'needsChoice' ? (
        <ChoiceCard />
      ) : state.status === 'signedIn' ? (
        <SignedInCard email={state.user?.email ?? ''} />
      ) : (
        <SignInCard loading={state.status === 'loading'} />
      )}
      <PrivacyCard />
    </div>
  )
}

function NotConfiguredCard() {
  return (
    <Card>
      <CardHeader
        icon={
          <SectionIcon token="text-muted">
            <CloudOff className="size-5" />
          </SectionIcon>
        }
        title="Account"
        subtitle="Il database online non è ancora collegato."
      />
      <p className="text-sm text-muted">
        Per vedere gli stessi dati su PC e telefono serve un database online (Supabase) collegato
        all’app pubblicata. I passi sono nel README del progetto, sezione «Account e
        sincronizzazione».
      </p>
      <p className="mt-3 text-sm text-muted">
        Intanto UrLife funziona normalmente: i dati restano su questo dispositivo e puoi spostarli
        con il backup (Impostazioni → Dati).
      </p>
    </Card>
  )
}

type Mode = 'signIn' | 'signUp'

function SignInCard({ loading }: { loading: boolean }) {
  const toast = useToast()
  const [mode, setMode] = useState<Mode>('signIn')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [show, setShow] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  const run = async (action: () => Promise<AuthResult>, onOk?: (r: AuthResult) => void) => {
    setBusy(true)
    setError(null)
    setNotice(null)
    const r = await action()
    setBusy(false)
    if (!r.ok) setError(r.error)
    else onOk?.(r)
  }

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    if (mode === 'signIn')
      void run(
        () => auth.signIn(email, password),
        () => toast.show('Accesso eseguito', { kind: 'success' }),
      )
    else
      void run(
        () => auth.signUp(email, password),
        (r) => {
          if (r.ok && r.needsConfirmation) {
            setNotice(r.message ?? null)
            setMode('signIn')
            setPassword('')
          } else toast.show('Account creato', { kind: 'success' })
        },
      )
  }

  return (
    <Card>
      <CardHeader
        icon={
          <SectionIcon token="accent">
            <UserRound className="size-5" />
          </SectionIcon>
        }
        title="Account"
        subtitle="Accedi per usare UrLife con gli stessi dati su PC e telefono."
      />
      <SegmentedControl<Mode>
        ariaLabel="Accedi o crea un account"
        className="mb-4 w-full"
        value={mode}
        onChange={(m) => {
          setMode(m)
          setError(null)
        }}
        options={[
          { value: 'signIn', label: 'Accedi' },
          { value: 'signUp', label: 'Crea account' },
        ]}
      />
      <form className="space-y-3" onSubmit={submit} noValidate>
        <TextField
          label="Email"
          type="email"
          inputMode="email"
          autoComplete="email"
          autoCapitalize="none"
          spellCheck={false}
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
        <TextField
          label="Password"
          type={show ? 'text' : 'password'}
          autoComplete={mode === 'signIn' ? 'current-password' : 'new-password'}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          hint={mode === 'signUp' ? `Almeno ${MIN_PASSWORD} caratteri.` : undefined}
        />
        <button
          type="button"
          className="-mt-1 inline-flex min-h-9 items-center gap-1.5 text-sm font-medium text-muted"
          onClick={() => setShow((s) => !s)}
          aria-pressed={show}
        >
          {show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
          {show ? 'Nascondi password' : 'Mostra password'}
        </button>

        {error && (
          <p
            role="alert"
            className="rounded-2xl bg-danger/10 px-4 py-3 text-sm"
            style={{ color: 'color-mix(in srgb, var(--ul-danger) 60%, var(--ul-text))' }}
          >
            {error}
          </p>
        )}
        {notice && (
          <p role="status" className="rounded-2xl bg-success/10 px-4 py-3 text-sm">
            {notice}
          </p>
        )}

        <Button type="submit" block size="lg" disabled={busy || loading}>
          {busy ? 'Attendi…' : mode === 'signIn' ? 'Accedi' : 'Crea account'}
        </Button>
        {mode === 'signIn' && (
          <Button
            variant="ghost"
            block
            disabled={busy || loading}
            onClick={() =>
              void run(
                () => auth.resetPassword(email),
                (r) => setNotice(r.ok ? (r.message ?? null) : null),
              )
            }
          >
            Password dimenticata?
          </Button>
        )}
      </form>
    </Card>
  )
}

function ChoiceCard() {
  const toast = useToast()
  return (
    <Card>
      <CardHeader
        icon={
          <SectionIcon token="warning">
            <CloudAlert className="size-5" />
          </SectionIcon>
        }
        title="Dati di un altro account"
        subtitle="La sincronizzazione aspetta la tua scelta."
      />
      <AccountChoice />
      <Button
        className="mt-1"
        variant="secondary"
        block
        icon={<LogOut className="size-4" />}
        onClick={async () => {
          const r = await auth.signOut()
          if (r.ok) toast.show('Sei uscito dall’account', { kind: 'info' })
        }}
      >
        Esci senza scegliere
      </Button>
    </Card>
  )
}

function SignedInCard({ email }: { email: string }) {
  const toast = useToast()
  const [busy, setBusy] = useState(false)
  const initial = email.trim().charAt(0).toUpperCase() || '?'
  const sync = useSyncStatus()

  const signOut = async () => {
    setBusy(true)
    const r = await auth.signOut()
    setBusy(false)
    if (r.ok) toast.show('Sei uscito dall’account', { kind: 'info' })
    else toast.show(r.error, { kind: 'error' })
  }

  return (
    <Card>
      <CardHeader
        icon={
          <SectionIcon token="success">
            <Cloud className="size-5" />
          </SectionIcon>
        }
        title="Account"
        subtitle="Sei collegato al database online."
      />
      <div className="flex items-center gap-3 rounded-2xl bg-surface-muted p-3">
        <span
          aria-hidden
          className="flex size-11 shrink-0 items-center justify-center rounded-full bg-accent text-lg font-semibold text-on-accent"
        >
          {initial}
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate font-semibold" title={email}>
            {email}
          </p>
          <Badge token={PHASE[sync.phase].token} className="mt-1">
            {PHASE[sync.phase].label}
          </Badge>
        </div>
      </div>
      <p className="mt-4 text-sm text-muted" aria-live="polite">
        {sync.phase === 'error' && sync.error ? (
          <span style={{ color: 'color-mix(in srgb, var(--ul-danger) 60%, var(--ul-text))' }}>
            Sincronizzazione non riuscita: {sync.error} Riprovo da solo tra poco.
          </span>
        ) : (
          PHASE[sync.phase].text
        )}
        {sync.lastSyncAt && (
          <span className="mt-1 block text-xs">
            Ultima sincronizzazione: {formatDateTime(sync.lastSyncAt)}
          </span>
        )}
      </p>
      <p className="mt-3 text-sm text-muted">
        Usa lo stesso account sul telefono e sul PC: le modifiche passano da sole tra i dispositivi,
        anche quelle fatte offline (partono appena torna la connessione).{' '}
        {sync.live
          ? 'Con l’app aperta su entrambi, quello che cambi su uno compare sull’altro in un paio di secondi.'
          : 'Con l’app aperta su entrambi, quello che cambi su uno compare sull’altro entro un minuto.'}
      </p>
      <Button
        className="mt-5"
        block
        icon={<RefreshCw className={cn('size-4', sync.phase === 'syncing' && 'animate-spin')} />}
        disabled={sync.phase === 'syncing'}
        onClick={async () => {
          if (await syncNow()) toast.show('Dati sincronizzati', { kind: 'success' })
        }}
      >
        Sincronizza ora
      </Button>
      <Button
        className="mt-2"
        variant="secondary"
        block
        icon={<LogOut className="size-4" />}
        disabled={busy}
        onClick={signOut}
      >
        Esci
      </Button>
      <p className="mt-2 text-center text-xs text-muted">
        Uscendo, i dati restano su questo dispositivo.
      </p>
    </Card>
  )
}

function NewPasswordCard() {
  const toast = useToast()
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setError(null)
    const r = await auth.updatePassword(password)
    setBusy(false)
    if (r.ok) toast.show('Password aggiornata', { kind: 'success' })
    else setError(r.error)
  }

  return (
    <Card>
      <CardHeader
        icon={
          <SectionIcon token="accent">
            <KeyRound className="size-5" />
          </SectionIcon>
        }
        title="Nuova password"
        subtitle="Scegli la nuova password del tuo account."
      />
      <form className="space-y-3" onSubmit={submit} noValidate>
        <TextField
          label="Nuova password"
          type="password"
          autoComplete="new-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          hint={`Almeno ${MIN_PASSWORD} caratteri.`}
          error={error ?? undefined}
        />
        <Button type="submit" block size="lg" disabled={busy}>
          {busy ? 'Attendi…' : 'Salva la nuova password'}
        </Button>
        <Button variant="ghost" block disabled={busy} onClick={auth.cancelRecovery}>
          Annulla
        </Button>
      </form>
    </Card>
  )
}

function PrivacyCard() {
  return (
    <Card variant="muted">
      <CardHeader
        icon={
          <SectionIcon token="personale">
            <ShieldCheck className="size-5" />
          </SectionIcon>
        }
        title="Dove sono i tuoi dati"
      />
      <ul className="space-y-2 text-sm text-muted">
        <li>
          <strong className="text-text">Su questo dispositivo, sempre.</strong> UrLife continua a
          funzionare anche offline e senza account.
        </li>
        <li>
          <strong className="text-text">Online, solo se accedi.</strong> I dati vanno nel database
          Supabase dell’app (server in Europa), sono leggibili solo con il tuo account e si
          allineano da soli tra i dispositivi.
        </li>
        <li>
          <strong className="text-text">La password</strong> non è mai salvata in UrLife: la
          controlla Supabase.
        </li>
      </ul>
    </Card>
  )
}
