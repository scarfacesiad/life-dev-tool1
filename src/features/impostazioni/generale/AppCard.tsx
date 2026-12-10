import { useState } from 'react'
import { Download, RefreshCw, Smartphone, WifiOff } from 'lucide-react'
import { Badge, Button, Card, CardHeader, useToast } from '@/components/ui'
import { promptInstall, useInstallState } from '@/app/pwa/install'

const INSTALL_TEXT = {
  installed: 'Stai usando UrLife come app.',
  available:
    'Aggiungila alla schermata Home o al desktop: si apre a tutto schermo come un’app vera.',
  ios: 'Su iPhone e iPad: in Safari tocca Condividi e poi «Aggiungi alla schermata Home».',
  manual: 'Dal menu del browser scegli «Installa app» o «Aggiungi a schermata Home».',
}

/** Installazione come app (PWA), uso offline, aggiornamenti e versione. */
export function AppCard({ icon }: { icon: React.ReactNode }) {
  const toast = useToast()
  const install = useInstallState()
  const [checking, setChecking] = useState(false)
  const offline = typeof navigator !== 'undefined' && !!navigator.serviceWorker?.controller

  const checkUpdates = async () => {
    const reg = await navigator.serviceWorker?.getRegistration().catch(() => undefined)
    if (!reg) {
      toast.show('Gli aggiornamenti si controllano solo nella versione pubblicata', {
        kind: 'info',
      })
      return
    }
    setChecking(true)
    try {
      await reg.update()
      // se c'è una versione nuova compare da solo il banner "Aggiorna"
      if (!reg.installing && !reg.waiting)
        toast.show('Hai già l’ultima versione', { kind: 'success' })
    } catch {
      toast.show('Controllo non riuscito: sei offline?', { kind: 'warning' })
    } finally {
      setChecking(false)
    }
  }

  return (
    <Card>
      <CardHeader
        icon={icon}
        title="App"
        subtitle={`UrLife ${__APP_VERSION__} · installazione e uso offline`}
      />
      <div className="space-y-4">
        <div className="flex items-start gap-3">
          <Smartphone className="mt-0.5 size-5 shrink-0 text-muted" aria-hidden />
          <div className="min-w-0 flex-1">
            <p className="flex flex-wrap items-center gap-2 text-sm font-semibold">
              Installazione
              {install === 'installed' && <Badge token="success">Installata</Badge>}
            </p>
            <p className="mt-0.5 text-sm text-muted">{INSTALL_TEXT[install]}</p>
            {install === 'available' && (
              <Button
                size="sm"
                className="mt-2"
                icon={<Download className="size-4" />}
                onClick={async () => {
                  if (await promptInstall()) toast.show('UrLife installata', { kind: 'success' })
                }}
              >
                Installa UrLife
              </Button>
            )}
          </div>
        </div>

        <div className="flex items-start gap-3">
          <WifiOff className="mt-0.5 size-5 shrink-0 text-muted" aria-hidden />
          <div className="min-w-0 flex-1">
            <p className="flex flex-wrap items-center gap-2 text-sm font-semibold">
              Offline
              {offline && <Badge token="success">Pronta</Badge>}
            </p>
            <p className="mt-0.5 text-sm text-muted">
              {offline
                ? 'L’app si apre anche senza rete; i dati sono solo su questo dispositivo.'
                : 'Si attiva dopo il primo caricamento della versione pubblicata. I dati sono comunque solo su questo dispositivo.'}
            </p>
          </div>
        </div>

        <Button
          size="sm"
          variant="secondary"
          icon={<RefreshCw className={checking ? 'size-4 animate-spin' : 'size-4'} />}
          disabled={checking}
          onClick={() => void checkUpdates()}
        >
          Cerca aggiornamenti
        </Button>
      </div>
    </Card>
  )
}
