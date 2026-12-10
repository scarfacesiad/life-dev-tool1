import { useRef, useState } from 'react'
import { AlertTriangle, Download, FileUp, ShieldCheck, Trash2 } from 'lucide-react'
import { Button, Card, CardHeader, Sheet, TextField, useToast } from '@/components/ui'
import { useSetting } from '@/db/settings'
import { cn } from '@/lib/cn'
import { useNow } from '@/lib/useNow'
import { useAuth } from '@/sync/auth'
import { useTheme } from '@/theme/ThemeProvider'
import { DEFAULT_THEME_SETTINGS } from '@/theme/themeSettings'
import {
  BACKUP_REMINDER_DAYS,
  clearAllData,
  parseBackupText,
  restoreBackup,
  SUMMARY_TABLES,
  type ParseResult,
} from './backup'
import { formatBackupAge, formatDateTime } from './format'
import { useExportBackup } from './useExportBackup'

export function DatiTab() {
  return (
    <div className="grid grid-cols-1 gap-4 md:gap-5 lg:grid-cols-2 lg:items-start">
      <ExportCard />
      <ImportCard />
      <ClearCard />
    </div>
  )
}

function ExportCard() {
  const { lastBackupAt } = useSetting('general')
  const now = useNow(60_000)
  const exportBackup = useExportBackup()
  const synced = useAuth().status === 'signedIn'
  const stale =
    !lastBackupAt || now - new Date(lastBackupAt).getTime() >= BACKUP_REMINDER_DAYS * 86_400_000
  return (
    <Card variant="strong">
      <CardHeader
        icon={
          <span className="flex size-10 items-center justify-center rounded-full bg-white/10">
            <ShieldCheck className="size-5" />
          </span>
        }
        title="Backup"
        subtitle={
          synced
            ? 'I dati sono su questo dispositivo e online, col tuo account.'
            : 'I dati di UrLife sono salvati solo su questo dispositivo.'
        }
      />
      <p className="text-3xl font-semibold tracking-tight">{formatBackupAge(lastBackupAt, now)}</p>
      <p className={cn('mt-1 text-sm', stale ? 'text-warning' : 'opacity-70')}>
        {lastBackupAt
          ? `Ultimo backup: ${formatDateTime(lastBackupAt)}`
          : 'Non hai ancora esportato un backup.'}
      </p>
      <p className="mt-4 text-sm opacity-70">
        Il file contiene tutti i dati, le impostazioni e il tema. Salvalo su Drive, via email o su
        un altro dispositivo. Se passano {BACKUP_REMINDER_DAYS} giorni senza backup, te lo ricordo
        in Home.
      </p>
      <Button
        className="mt-5"
        block
        size="lg"
        icon={<Download className="size-5" />}
        onClick={exportBackup}
      >
        Esporta backup
      </Button>
    </Card>
  )
}

function ImportCard() {
  const fileRef = useRef<HTMLInputElement>(null)
  const [result, setResult] = useState<ParseResult | null>(null)
  const [fileName, setFileName] = useState('')

  const onFile = async (file: File | undefined) => {
    if (!file) return
    setFileName(file.name)
    setResult(parseBackupText(await file.text()))
    if (fileRef.current) fileRef.current.value = ''
  }

  return (
    <Card>
      <CardHeader
        icon={
          <span className="flex size-10 items-center justify-center rounded-full bg-accent/15 text-accent">
            <FileUp className="size-5" />
          </span>
        }
        title="Importa un backup"
        subtitle="Ripristina i dati da un file esportato da UrLife."
      />
      <p className="text-sm text-muted">
        L'importazione <strong className="text-text">sostituisce</strong> tutti i dati attuali di
        questo dispositivo con quelli del file. Prima di importare vedrai cosa contiene.
      </p>
      <Button
        className="mt-4"
        variant="secondary"
        block
        icon={<FileUp className="size-4" />}
        onClick={() => fileRef.current?.click()}
      >
        Scegli il file di backup
      </Button>
      <input
        ref={fileRef}
        type="file"
        accept="application/json,.json"
        className="hidden"
        aria-label="File di backup da importare"
        onChange={(e) => onFile(e.target.files?.[0])}
      />
      <ImportSheet result={result} fileName={fileName} onClose={() => setResult(null)} />
    </Card>
  )
}

function ImportSheet({
  result,
  fileName,
  onClose,
}: {
  result: ParseResult | null
  fileName: string
  onClose: () => void
}) {
  const { setSettings } = useTheme()
  const toast = useToast()
  const exportBackup = useExportBackup()
  const [busy, setBusy] = useState(false)
  const everywhere = useAuth().status === 'signedIn'

  const doImport = async () => {
    if (!result?.ok) return
    setBusy(true)
    try {
      await restoreBackup(result.backup, { everywhere })
      if (result.backup.theme) setSettings(result.backup.theme)
      onClose()
      toast.show('Backup importato: tutti i dati sono stati ripristinati', { kind: 'success' })
    } catch {
      toast.show('Importazione non riuscita: i dati attuali non sono stati toccati', {
        kind: 'error',
        duration: 6000,
      })
    } finally {
      setBusy(false)
    }
  }

  return (
    <Sheet
      open={result != null}
      onClose={onClose}
      title={result?.ok ? 'Importare questo backup?' : 'File non valido'}
      size="sm"
    >
      {result && !result.ok && (
        <div className="grid gap-4">
          <p className="flex items-start gap-2 text-sm">
            <AlertTriangle className="mt-0.5 size-4 shrink-0 text-danger" />
            <span>
              {result.error}
              <span className="mt-1 block text-xs text-muted">{fileName}</span>
            </span>
          </p>
          <Button variant="secondary" block onClick={onClose}>
            Chiudi
          </Button>
        </div>
      )}
      {result?.ok && (
        <div className="grid gap-4">
          <p className="text-sm text-muted">
            {result.backup.exportedAt
              ? `Esportato il ${formatDateTime(result.backup.exportedAt)}`
              : fileName}
          </p>
          <ul className="grid grid-cols-1 gap-1 rounded-2xl bg-surface-muted p-3 text-sm">
            {SUMMARY_TABLES.map(([table, label]) => (
              <li key={table} className="flex justify-between gap-3">
                <span className="text-muted">{label}</span>
                <span className="font-semibold tabular-nums">{result.counts[table] ?? 0}</span>
              </li>
            ))}
            <li className="flex justify-between gap-3">
              <span className="text-muted">Tema e colori</span>
              <span className="font-semibold">{result.backup.theme ? 'Sì' : 'No'}</span>
            </li>
          </ul>
          {result.unknownTables.length > 0 && (
            <p className="text-xs text-muted">
              Alcuni dati del file non sono riconosciuti da questa versione e verranno ignorati.
            </p>
          )}
          <p className="flex items-start gap-2 rounded-2xl bg-warning/12 p-3 text-sm">
            <AlertTriangle className="mt-0.5 size-4 shrink-0 text-warning" />
            {everywhere
              ? 'Tutti i dati attuali verranno sostituiti, anche online e sugli altri dispositivi collegati al tuo account. Se vuoi conservarli, esportali prima.'
              : 'Tutti i dati attuali verranno sostituiti. Se vuoi conservarli, esportali prima.'}
          </p>
          <div className="grid gap-2 sm:grid-cols-2">
            <Button
              variant="secondary"
              onClick={exportBackup}
              icon={<Download className="size-4" />}
            >
              Esporta i dati attuali
            </Button>
            <Button onClick={doImport} disabled={busy}>
              {busy ? 'Importo…' : 'Importa e sostituisci'}
            </Button>
          </div>
        </div>
      )}
    </Sheet>
  )
}

const CONFIRM_WORD = 'CANCELLA'

function ClearCard() {
  const { setSettings } = useTheme()
  const toast = useToast()
  const exportBackup = useExportBackup()
  const [step, setStep] = useState<0 | 1 | 2>(0)
  const [resetTheme, setResetTheme] = useState(false)
  const [word, setWord] = useState('')
  const [busy, setBusy] = useState(false)
  const everywhere = useAuth().status === 'signedIn'

  const close = () => {
    setStep(0)
    setWord('')
    setResetTheme(false)
  }

  const clear = async () => {
    setBusy(true)
    try {
      await clearAllData({ everywhere })
      if (resetTheme) setSettings(DEFAULT_THEME_SETTINGS)
      close()
      toast.show('Tutti i dati sono stati cancellati', { kind: 'success' })
    } catch {
      toast.show('Cancellazione non riuscita', { kind: 'error' })
    } finally {
      setBusy(false)
    }
  }

  return (
    <Card>
      <CardHeader
        icon={
          <span className="flex size-10 items-center justify-center rounded-full bg-danger/12 text-danger">
            <Trash2 className="size-5" />
          </span>
        }
        title="Cancella tutti i dati"
        subtitle="UrLife torna come al primo avvio."
      />
      <p className="text-sm text-muted">
        Elimina movimenti, to-do, dipendenze, sonno, obiettivi, check-in, calendario, fitness e
        impostazioni{' '}
        {everywhere ? 'da tutti i dispositivi e dal database online' : 'da questo dispositivo'}. Non
        si può annullare: esporta prima un backup.
      </p>
      <Button className="mt-4" variant="danger" block onClick={() => setStep(1)}>
        Cancella tutti i dati…
      </Button>

      <Sheet
        open={step > 0}
        onClose={close}
        title={step === 1 ? 'Cancellare tutti i dati?' : 'Conferma definitiva'}
        size="sm"
        placement="center"
      >
        {step === 1 && (
          <div className="grid gap-4">
            <p className="text-sm text-muted">
              Verranno eliminati tutti i dati di UrLife{' '}
              {everywhere
                ? 'su questo dispositivo, online e sugli altri dispositivi collegati al tuo account'
                : 'su questo dispositivo'}
              . Ripartirai con le categorie, le domande e le dipendenze di esempio iniziali.
            </p>
            <label className="flex min-h-11 cursor-pointer items-center gap-3 text-sm">
              <input
                type="checkbox"
                className="size-5 accent-[var(--ul-accent)]"
                checked={resetTheme}
                onChange={(e) => setResetTheme(e.target.checked)}
              />
              Ripristina anche aspetto e temi salvati
            </label>
            <Button
              variant="secondary"
              icon={<Download className="size-4" />}
              onClick={exportBackup}
            >
              Esporta prima un backup
            </Button>
            <div className="flex gap-3">
              <Button variant="secondary" className="flex-1" onClick={close}>
                Annulla
              </Button>
              <Button variant="danger" className="flex-1" onClick={() => setStep(2)}>
                Continua
              </Button>
            </div>
          </div>
        )}
        {step === 2 && (
          <div className="grid gap-4">
            <p className="text-sm text-muted">
              Ultimo passo: scrivi <strong className="text-text">{CONFIRM_WORD}</strong> per
              confermare. Questa operazione non si può annullare.
            </p>
            <TextField
              label="Conferma"
              aria-label="Scrivi CANCELLA per confermare"
              value={word}
              autoFocus
              autoComplete="off"
              autoCapitalize="characters"
              onChange={(e) => setWord(e.target.value)}
              placeholder={CONFIRM_WORD}
            />
            <div className="flex gap-3">
              <Button variant="secondary" className="flex-1" onClick={close}>
                Annulla
              </Button>
              <Button
                variant="danger"
                className="flex-1"
                disabled={word.trim().toUpperCase() !== CONFIRM_WORD || busy}
                onClick={clear}
              >
                {busy ? 'Cancello…' : 'Cancella tutto'}
              </Button>
            </div>
          </div>
        )}
      </Sheet>
    </Card>
  )
}
