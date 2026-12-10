import { ShieldCheck } from 'lucide-react'
import { Button, Card } from '@/components/ui'
import { useSettingMaybe } from '@/db/settings'
import { useNow } from '@/lib/useNow'
import { backupReminderDue, snoozeBackupReminder } from './backup'
import { formatBackupAge } from './format'
import { useExportBackup } from './useExportBackup'

/** Promemoria settimanale in Home: "È ora di fare un backup" con Esporta / Più tardi. */
export function BackupBanner({ className }: { className?: string }) {
  const general = useSettingMaybe('general')
  const now = useNow(60_000)
  const exportBackup = useExportBackup()
  if (!general || !backupReminderDue(general, new Date(now))) return null
  return (
    <Card className={className}>
      <div className="flex items-start gap-4">
        <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-accent/15 text-accent">
          <ShieldCheck className="size-5" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="font-semibold">È ora di fare un backup</p>
          <p className="text-sm text-muted">
            {general.lastBackupAt
              ? `Ultimo backup: ${formatBackupAge(general.lastBackupAt, now).toLowerCase()}.`
              : 'Non hai ancora salvato una copia dei tuoi dati.'}{' '}
            I dati sono solo su questo dispositivo.
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <Button size="sm" onClick={exportBackup}>
              Esporta ora
            </Button>
            <Button size="sm" variant="ghost" onClick={() => void snoozeBackupReminder()}>
              Più tardi
            </Button>
          </div>
        </div>
      </div>
    </Card>
  )
}
