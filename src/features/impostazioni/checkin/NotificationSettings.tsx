import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { AlertTriangle, BellRing, CheckCircle2, Cloud, Loader2 } from 'lucide-react'
import { Button, Switch, useToast } from '@/components/ui'
import { setSetting } from '@/db/settings'
import {
  notificationSupport,
  requestNotificationPermission,
  showTestNotification,
  type NotificationSupport,
} from '@/features/checkin/notifications'
import { pushConfigured, pushStore, usePushState, type PushPhase } from '@/features/checkin/push'
import { useAuth } from '@/sync/auth'

const STATUS: Partial<Record<NotificationSupport, string>> = {
  denied:
    'Le notifiche sono bloccate per UrLife. Sbloccale dalle impostazioni del sito nel browser (icona accanto all’indirizzo) e riprova.',
  'ios-install':
    'Su iPhone e iPad le notifiche funzionano solo con UrLife aggiunta alla schermata Home: Condividi → «Aggiungi alla schermata Home», poi aprila da lì.',
  unsupported: 'Questo browser non supporta le notifiche.',
}

/** Stato della notifica ad app chiusa (Web Push), sotto l'interruttore. */
const PUSH_STATUS: Record<
  Exclude<PushPhase, 'off'>,
  { text: string; tone: 'ok' | 'busy' | 'warn' }
> = {
  active: {
    text: 'Arriva anche ad app chiusa: la manda il server (anche su iPhone e PC).',
    tone: 'ok',
  },
  connecting: { text: 'Collego la notifica ad app chiusa…', tone: 'busy' },
  unsupported: {
    text: 'Questo browser non riceve notifiche ad app chiusa: resta quella con l’app aperta.',
    tone: 'warn',
  },
  'server-missing': {
    text: 'Per riceverla ad app chiusa manca il server delle notifiche su Supabase (funzione «checkin-push», vedi README).',
    tone: 'warn',
  },
  'sql-missing': {
    text: 'Per riceverla ad app chiusa manca lo script «push.sql» nel database Supabase (vedi README).',
    tone: 'warn',
  },
  offline: {
    text: 'Sei offline: collego la notifica ad app chiusa appena torni online.',
    tone: 'busy',
  },
  error: { text: 'Non sono riuscito a collegare la notifica ad app chiusa.', tone: 'warn' },
}

function PushStatusLine() {
  const { phase, error } = usePushState()
  if (phase === 'off') return null
  const s = PUSH_STATUS[phase]
  const Icon = s.tone === 'ok' ? CheckCircle2 : s.tone === 'busy' ? Loader2 : AlertTriangle
  return (
    <p
      role="status"
      className="mt-2 flex gap-2 rounded-2xl bg-surface-muted p-3 text-xs"
      data-push-phase={phase}
    >
      <Icon
        className={
          s.tone === 'ok'
            ? 'size-4 shrink-0 text-success'
            : s.tone === 'busy'
              ? 'size-4 shrink-0 animate-spin text-muted'
              : 'size-4 shrink-0 text-warning'
        }
        aria-hidden
      />
      <span>
        {s.text}
        {phase === 'error' && error ? ` (${error})` : ''}
        {(phase === 'error' || phase === 'server-missing' || phase === 'sql-missing') && (
          <>
            {' '}
            <button
              type="button"
              className="font-semibold underline underline-offset-2"
              onClick={() => void pushStore.refresh()}
            >
              Riprova
            </button>
          </>
        )}
      </span>
    </p>
  )
}

/** Interruttore della notifica del check-in, con lo stato del permesso del browser. */
export function NotificationSettings({ enabled, time }: { enabled: boolean; time: string }) {
  const toast = useToast()
  const [support, setSupport] = useState(notificationSupport)
  const { status } = useAuth()
  const push = usePushState()

  // il permesso può cambiare dalle impostazioni del browser mentre l'app è aperta
  useEffect(() => {
    const refresh = () => setSupport(notificationSupport())
    window.addEventListener('focus', refresh)
    document.addEventListener('visibilitychange', refresh)
    return () => {
      window.removeEventListener('focus', refresh)
      document.removeEventListener('visibilitychange', refresh)
    }
  }, [])

  const on = enabled && support === 'granted'

  const toggle = async (next: boolean) => {
    if (!next) {
      await setSetting('checkin', { notificationsEnabled: false })
      return
    }
    const s = await requestNotificationPermission()
    setSupport(s)
    if (s === 'granted') {
      await setSetting('checkin', { notificationsEnabled: true, lastNotifiedDay: null })
      toast.show(`Notifica attivata: alle ${time} se il check-in non è fatto`, { kind: 'success' })
    } else {
      toast.show(STATUS[s] ?? 'Permesso per le notifiche non concesso', {
        kind: 'warning',
        duration: 6000,
      })
    }
  }

  const test = async () => {
    if (push.phase === 'active') {
      // prova vera: la manda il server, come quella del check-in
      const r = await pushStore.sendTest()
      if (r.ok) {
        toast.show('Prova inviata dal server: arriva entro pochi secondi', { kind: 'success' })
        return
      }
      toast.show(r.error, { kind: 'warning', duration: 6000 })
    }
    try {
      await showTestNotification()
    } catch {
      toast.show('Non sono riuscito a mostrare la notifica', { kind: 'error' })
    }
  }

  return (
    <div className="mt-4 border-t border-border pt-3">
      <Switch
        checked={on}
        onChange={(v) => void toggle(v)}
        label={
          <span className="flex items-center gap-2 font-medium">
            <BellRing className="size-4 text-checkin" aria-hidden />
            Notifica sul dispositivo
          </span>
        }
      />
      {STATUS[support] && support !== 'granted' && (
        <p className="mt-2 flex gap-2 rounded-2xl bg-surface-muted p-3 text-xs">
          <AlertTriangle className="size-4 shrink-0 text-warning" aria-hidden />
          {STATUS[support]}
        </p>
      )}
      {on && <PushStatusLine />}
      <p className="mt-2 text-xs text-muted">
        Arriva con UrLife aperta, anche in un’altra scheda o in background.{' '}
        {pushConfigured && status === 'signedIn' ? (
          push.phase === 'active' ? null : (
            <>Ad app chiusa serve il server delle notifiche (vedi sopra). </>
          )
        ) : pushConfigured ? (
          <>
            Per riceverla anche ad app chiusa (iPhone e PC compresi){' '}
            <Link
              to="/impostazioni?tab=account"
              className="font-semibold underline underline-offset-2"
            >
              accedi con il tuo account
            </Link>
            .{' '}
          </>
        ) : (
          <>
            Ad app chiusa dipende dal browser (su Android con l’app installata di solito sì, su
            iPhone no).{' '}
          </>
        )}
        Il promemoria in app resta sempre attivo.
      </p>
      {on && (
        <Button
          size="sm"
          variant="secondary"
          className="mt-3"
          icon={push.phase === 'active' ? <Cloud className="size-4" /> : undefined}
          onClick={() => void test()}
        >
          {push.phase === 'active' ? 'Invia una prova dal server' : 'Invia una prova'}
        </Button>
      )}
    </div>
  )
}
