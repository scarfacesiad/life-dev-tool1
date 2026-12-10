import { useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { Sheet, useToast } from '@/components/ui'
import { AccountChoice } from '@/features/impostazioni/account/AccountChoice'
import { needsAttention, SYNC_PHASE } from '@/features/impostazioni/account/syncPhase'
import { cn } from '@/lib/cn'
import { useAuth } from '@/sync/auth'
import { onSyncNotice, useSyncStatus } from '@/sync/manager'
import { tokenVar } from '@/theme/tokens'

const ACCOUNT_PATH = '/impostazioni?tab=account'

/**
 * Stato della sincronizzazione (Sincronizzato / In attesa / Offline / …): nella sidebar su PC e
 * nel foglio "Altro" su telefono. Porta a Impostazioni → Account.
 */
export function SyncIndicator({
  onDark,
  onNavigate,
  className,
}: {
  onDark?: boolean
  onNavigate?: () => void
  className?: string
}) {
  const signedIn = useAuth().status === 'signedIn'
  const sync = useSyncStatus()
  if (!signedIn) return null
  const p = SYNC_PHASE[sync.phase]
  const Icon = p.icon
  const attention = needsAttention(sync.phase)
  const detail = sync.phase === 'synced' && sync.live ? 'Aggiornamento istantaneo' : 'Account'
  return (
    <Link
      to={ACCOUNT_PATH}
      onClick={onNavigate}
      aria-label={`Sincronizzazione: ${p.label}. Apri l’account`}
      className={cn(
        'flex min-h-11 items-center gap-3 rounded-full py-1 pr-3 pl-1.5 text-sm transition',
        onDark
          ? 'text-on-strong/80 hover:bg-white/10 hover:text-on-strong'
          : 'bg-surface shadow-soft',
        className,
      )}
    >
      <span
        className={cn(
          'relative flex size-8 shrink-0 items-center justify-center rounded-full',
          onDark ? 'bg-white/10' : 'bg-surface-muted',
        )}
      >
        <Icon
          className={cn('size-4', sync.phase === 'syncing' && 'animate-pulse')}
          style={{ color: onDark && p.token === 'text-muted' ? undefined : tokenVar(p.token) }}
          aria-hidden
        />
        {attention && (
          <span
            className={cn(
              'absolute -top-0.5 -right-0.5 size-2.5 rounded-full bg-danger ring-2',
              onDark ? 'ring-surface-strong' : 'ring-surface',
            )}
            aria-hidden
          />
        )}
      </span>
      <span className="min-w-0 leading-tight">
        <span className="block truncate font-semibold">{p.label}</span>
        <span className={cn('block truncate text-xs', onDark ? 'text-on-strong/55' : 'text-muted')}>
          {detail}
        </span>
      </span>
    </Link>
  )
}

/**
 * Cose della sync da dire una volta: il primo collegamento (dati uniti) e la domanda quando sul
 * dispositivo ci sono i dati di un altro account.
 */
export function SyncPrompts() {
  const toast = useToast()
  const sync = useSyncStatus()
  const email = useAuth().user?.email ?? ''
  // "Decidi dopo": resta l'indicatore; per un'altra coppia di account la domanda si ripresenta
  const askKey = sync.phase === 'needsChoice' ? `${sync.otherAccount}→${email}` : null
  const [dismissedKey, setDismissedKey] = useState<string | null>(null)
  const dismiss = () => setDismissedKey(askKey)
  // in Impostazioni → Account la stessa domanda è già nella pagina
  const { pathname, search } = useLocation()
  const onAccountTab =
    pathname.startsWith('/impostazioni') && new URLSearchParams(search).get('tab') === 'account'

  useEffect(
    () =>
      onSyncNotice((n) => {
        if (n.kind !== 'linked') return
        const parts = [
          n.pulled ? `${n.pulled} ricevut${n.pulled === 1 ? 'o' : 'i'}` : null,
          n.pushed ? `${n.pushed} inviat${n.pushed === 1 ? 'o' : 'i'}` : null,
        ].filter(Boolean)
        toast.show(
          `Dispositivo collegato: i suoi dati sono stati uniti a quelli del tuo account${parts.length ? ` (${parts.join(', ')})` : ''}.`,
          { kind: 'success', duration: 6000 },
        )
      }),
    [toast],
  )

  return (
    <Sheet
      open={askKey !== null && askKey !== dismissedKey && !onAccountTab}
      onClose={dismiss}
      title="Dati di un altro account"
      placement="center"
      size="sm"
    >
      <AccountChoice />
      <p className="mt-2 text-center text-xs text-muted">
        Finché non scegli, questo dispositivo non si sincronizza.{' '}
        <button type="button" className="font-semibold underline" onClick={dismiss}>
          Decidi dopo
        </button>
      </p>
    </Sheet>
  )
}
