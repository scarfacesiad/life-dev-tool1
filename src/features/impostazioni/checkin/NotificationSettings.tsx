import { useEffect, useState } from 'react'
import { AlertTriangle, BellRing } from 'lucide-react'
import { Button, Switch, useToast } from '@/components/ui'
import { setSetting } from '@/db/settings'
import {
  notificationSupport,
  requestNotificationPermission,
  showTestNotification,
  type NotificationSupport,
} from '@/features/checkin/notifications'

const STATUS: Partial<Record<NotificationSupport, string>> = {
  denied:
    'Le notifiche sono bloccate per UrLife. Sbloccale dalle impostazioni del sito nel browser (icona accanto all’indirizzo) e riprova.',
  'ios-install':
    'Su iPhone e iPad le notifiche funzionano solo con UrLife aggiunta alla schermata Home: Condividi → «Aggiungi alla schermata Home», poi aprila da lì.',
  unsupported: 'Questo browser non supporta le notifiche.',
}

/** Interruttore della notifica del check-in, con lo stato del permesso del browser. */
export function NotificationSettings({ enabled, time }: { enabled: boolean; time: string }) {
  const toast = useToast()
  const [support, setSupport] = useState(notificationSupport)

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
      <p className="mt-2 text-xs text-muted">
        Arriva con UrLife aperta, anche in un’altra scheda o in background. Ad app chiusa dipende
        dal browser (su Android con l’app installata di solito sì, su iPhone no): il promemoria in
        app resta sempre attivo.
      </p>
      {on && (
        <Button size="sm" variant="secondary" className="mt-3" onClick={() => void test()}>
          Invia una prova
        </Button>
      )}
    </div>
  )
}
