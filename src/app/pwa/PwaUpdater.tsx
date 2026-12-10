import { useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { RefreshCw, X } from 'lucide-react'
import { useRegisterSW } from 'virtual:pwa-register/react'
import { useToast } from '@/components/ui'

/** Ogni quanto chiedere al server se c'è una versione nuova (l'app resta aperta a lungo sul telefono). */
const UPDATE_CHECK_MS = 60 * 60 * 1000

/**
 * Registra il service worker, avvisa quando l'app è pronta offline e quando c'è un aggiornamento
 * (banner "Aggiorna": niente ricarica automatica, potrei essere a metà di un allenamento).
 * Gestisce anche il tocco su una notifica con l'app già aperta (il service worker manda l'indirizzo).
 */
export function PwaUpdater() {
  const toast = useToast()
  const navigate = useNavigate()
  const {
    needRefresh: [needRefresh, setNeedRefresh],
    offlineReady: [offlineReady, setOfflineReady],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisteredSW(_url, reg) {
      if (reg) window.setInterval(() => void reg.update().catch(() => {}), UPDATE_CHECK_MS)
    },
  })

  useEffect(() => {
    if (!offlineReady) return
    toast.show('UrLife ora funziona anche offline', { kind: 'success' })
    setOfflineReady(false)
  }, [offlineReady, setOfflineReady, toast])

  useEffect(() => {
    if (!('serviceWorker' in navigator)) return
    const onMessage = (e: MessageEvent) => {
      if (e.data?.type === 'urlife:navigate' && typeof e.data.url === 'string') navigate(e.data.url)
    }
    navigator.serviceWorker.addEventListener('message', onMessage)
    return () => navigator.serviceWorker.removeEventListener('message', onMessage)
  }, [navigate])

  if (!needRefresh) return null
  return (
    // in alto su telefono e in basso a destra su PC: lontano dai toast (in basso / in alto a destra)
    <div className="pointer-events-none fixed inset-x-0 top-[max(0.75rem,env(safe-area-inset-top))] z-[60] flex justify-center px-4 md:top-auto md:right-5 md:bottom-5 md:left-auto">
      <div
        role="alert"
        className="pointer-events-auto flex w-full max-w-sm animate-pop-in items-center gap-3 rounded-2xl bg-surface-strong py-2 pr-2 pl-4 text-sm text-on-strong shadow-soft"
      >
        <RefreshCw className="size-5 shrink-0 text-accent" aria-hidden />
        <span className="flex-1">È disponibile una nuova versione di UrLife.</span>
        <button
          type="button"
          onClick={() => void updateServiceWorker(true)}
          className="min-h-11 rounded-full bg-accent px-4 font-semibold text-on-accent"
        >
          Aggiorna
        </button>
        <button
          type="button"
          aria-label="Più tardi"
          onClick={() => setNeedRefresh(false)}
          className="flex size-11 items-center justify-center rounded-full text-on-strong/70 hover:bg-white/10"
        >
          <X className="size-5" />
        </button>
      </div>
    </div>
  )
}
