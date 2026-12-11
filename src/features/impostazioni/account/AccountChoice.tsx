import { useState } from 'react'
import { Download, Merge, Trash2 } from 'lucide-react'
import { Button, useToast } from '@/components/ui'
import { useExportBackup } from '@/features/impostazioni/dati/useExportBackup'
import { cn } from '@/lib/cn'
import { useAuth } from '@/sync/auth'
import { chooseAccountData, useSyncStatus } from '@/sync/manager'

/**
 * Domanda al cambio di account sullo stesso dispositivo: i dati locali sono di un altro account.
 * Usata nel dialog globale e nella scheda Impostazioni → Account.
 */
export function AccountChoice({ onDone }: { onDone?: () => void }) {
  const toast = useToast()
  const exportBackup = useExportBackup()
  const email = useAuth().user?.email ?? ''
  const { otherAccount } = useSyncStatus()
  const [busy, setBusy] = useState<'merge' | 'replace' | null>(null)

  const choose = async (choice: 'merge' | 'replace') => {
    setBusy(choice)
    try {
      await chooseAccountData(choice)
      onDone?.()
      toast.show(
        choice === 'merge'
          ? 'Unisco i dati di questo dispositivo al tuo account…'
          : 'Dati del vecchio account tolti da questo dispositivo. Scarico i tuoi…',
        { kind: 'info' },
      )
    } catch {
      toast.show('Operazione non riuscita, riprova', { kind: 'error' })
    } finally {
      setBusy(null)
    }
  }

  const other = otherAccount ? (
    <strong className="text-text">{otherAccount}</strong>
  ) : (
    'un altro account'
  )

  return (
    <div>
      <p className="text-sm text-muted">
        I dati salvati su questo dispositivo appartengono a {other}. Cosa vuoi farne ora che sei
        entrato con <strong className="text-text">{email}</strong>?
      </p>
      <div className="mt-4 space-y-2">
        <ChoiceButton
          icon={<Merge className="size-5" />}
          title="Uniscili a questo account"
          text={`I dati di questo dispositivo si aggiungono a quelli di ${email || 'questo account'}.`}
          disabled={!!busy}
          busy={busy === 'merge'}
          onClick={() => void choose('merge')}
        />
        <ChoiceButton
          danger
          icon={<Trash2 className="size-5" />}
          title="Cancellali da questo dispositivo"
          text="Restano nel vecchio account (le modifiche già sincronizzate); qui scarichi solo i dati di questo account."
          disabled={!!busy}
          busy={busy === 'replace'}
          onClick={() => void choose('replace')}
        />
      </div>
      <Button
        className="mt-3"
        variant="ghost"
        size="sm"
        block
        icon={<Download className="size-4" />}
        disabled={!!busy}
        onClick={() => void exportBackup()}
      >
        Esporta prima un backup
      </Button>
    </div>
  )
}

function ChoiceButton({
  icon,
  title,
  text,
  danger,
  disabled,
  busy,
  onClick,
}: {
  icon: React.ReactNode
  title: string
  text: string
  danger?: boolean
  disabled?: boolean
  busy?: boolean
  onClick: () => void
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className="flex w-full items-start gap-3 rounded-2xl border border-border bg-surface p-3 text-left transition hover:bg-surface-muted disabled:opacity-50"
    >
      <span
        className={cn(
          'flex size-10 shrink-0 items-center justify-center rounded-full',
          danger ? 'bg-danger/12 text-danger' : 'bg-accent/15 text-accent',
        )}
        aria-hidden
      >
        {icon}
      </span>
      <span className="min-w-0">
        <span className="block font-semibold">{busy ? 'Attendi…' : title}</span>
        <span className="mt-0.5 block text-sm text-muted">{text}</span>
      </span>
    </button>
  )
}
