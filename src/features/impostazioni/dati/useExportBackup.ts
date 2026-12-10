import { useToast } from '@/components/ui'
import { downloadJson } from '@/lib/download'
import { useTheme } from '@/theme/ThemeProvider'
import { backupFileName, buildBackup, markBackupDone } from './backup'

/** Esporta il backup completo e segna la data: usato qui e dal promemoria in Home. */
export function useExportBackup() {
  const { settings } = useTheme()
  const toast = useToast()
  return async () => {
    try {
      const backup = await buildBackup(settings)
      downloadJson(backupFileName(), backup)
      await markBackupDone(backup.exportedAt)
      toast.show('Backup esportato: conservalo in un posto sicuro', { kind: 'success' })
    } catch {
      toast.show('Esportazione non riuscita', { kind: 'error' })
    }
  }
}
