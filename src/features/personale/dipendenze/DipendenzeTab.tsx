import { useState } from 'react'
import { ArchiveRestore, Plus, Trash2 } from 'lucide-react'
import { Button, Card, ConfirmDialog, EmptyState, IconButton, useToast } from '@/components/ui'
import type { Addiction } from '@/db/types'
import { useToday } from '@/lib/useToday'
import { AddictionCard } from './AddictionCard'
import { AddictionForm } from './AddictionForm'
import { AddMinutesSheet } from './AddMinutesSheet'
import { HistorySheet } from './HistorySheet'
import {
  deleteAddiction,
  setArchived,
  useAddictions,
  useArchivedAddictions,
  useDayTotals,
  useMonthCategorySpend,
} from './api'
import { StatsPanel } from './StatsPanel'
import { monthOfDay } from '@/lib/dates'
import { formatEuro } from '@/lib/money'

export function DipendenzeTab() {
  const today = useToday()
  const addictions = useAddictions()
  const archived = useArchivedAddictions()
  const totals = useDayTotals(today)
  const toast = useToast()

  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<Addiction | undefined>()
  const [history, setHistory] = useState<Addiction | null>(null)
  const [minutesFor, setMinutesFor] = useState<Addiction | null>(null)
  const [toDelete, setToDelete] = useState<Addiction | null>(null)

  const openNew = () => {
    setEditing(undefined)
    setFormOpen(true)
  }

  return (
    <>
      <div className="mb-4 flex items-center justify-between gap-3">
        <p className="text-sm text-muted">
          {addictions.length
            ? 'Tocca +1 ogni volta. I dati di oggi si azzerano alle 04:00.'
            : 'Tieni traccia di quello che vuoi ridurre.'}
        </p>
        <Button size="sm" variant="secondary" icon={<Plus className="size-4" />} onClick={openNew}>
          Nuova
        </Button>
      </div>

      {addictions.length === 0 ? (
        <Card padded={false}>
          <EmptyState
            icon={<span className="text-3xl">🎯</span>}
            title="Nessuna dipendenza attiva"
            description="Aggiungi qualcosa da monitorare: conteggi (es. sigarette) o tempo (es. scrolling)."
            actionLabel="Aggiungi dipendenza"
            onAction={openNew}
          />
        </Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {addictions.map((a) => (
            <AddictionCard
              key={a.id}
              addiction={a}
              total={totals[a.id] ?? 0}
              day={today}
              actions={{
                onEdit: () => {
                  setEditing(a)
                  setFormOpen(true)
                },
                onHistory: () => setHistory(a),
                onAddMinutes: () => setMinutesFor(a),
                onArchive: async () => {
                  await setArchived(a, true)
                  toast.show(`"${a.name}" archiviata`, {
                    action: { label: 'Annulla', onClick: () => setArchived(a, false) },
                  })
                },
                onDelete: () => setToDelete(a),
              }}
              footer={<SpendFooter addiction={a} month={monthOfDay(today)} />}
            />
          ))}
        </div>
      )}

      {addictions.length > 0 && <StatsPanel addictions={addictions} today={today} />}

      {archived.length > 0 && (
        <details className="mt-8">
          <summary className="cursor-pointer text-sm font-semibold text-muted">
            Archiviate ({archived.length})
          </summary>
          <ul className="mt-3 divide-y divide-border rounded-3xl bg-surface px-4">
            {archived.map((a) => (
              <li key={a.id} className="flex min-h-14 items-center gap-3">
                <span className="text-xl">{a.emoji}</span>
                <span className="flex-1">{a.name}</span>
                <IconButton label="Ripristina" variant="ghost" size="sm" onClick={() => setArchived(a, false)}>
                  <ArchiveRestore className="size-4" />
                </IconButton>
                <IconButton label="Elimina" variant="ghost" size="sm" onClick={() => setToDelete(a)}>
                  <Trash2 className="size-4 text-danger" />
                </IconButton>
              </li>
            ))}
          </ul>
        </details>
      )}

      <AddictionForm open={formOpen} onClose={() => setFormOpen(false)} addiction={editing} />
      <HistorySheet addiction={history} onClose={() => setHistory(null)} />
      <AddMinutesSheet addiction={minutesFor} onClose={() => setMinutesFor(null)} />
      <ConfirmDialog
        open={!!toDelete}
        title={`Eliminare "${toDelete?.name}"?`}
        message="Verranno eliminati anche tutti i dati registrati. Se vuoi solo nasconderla, usa Archivia."
        confirmLabel="Elimina"
        danger
        onCancel={() => setToDelete(null)}
        onConfirm={async () => {
          if (toDelete) await deleteAddiction(toDelete.id)
          setToDelete(null)
        }}
      />
    </>
  )
}

/** "Questo mese: 45,00 € in sigarette" se la dipendenza è collegata a una categoria di spesa. */
function SpendFooter({ addiction, month }: { addiction: Addiction; month: string }) {
  const spent = useMonthCategorySpend(addiction.expenseCategoryId, month)
  if (!spent) return null
  return (
    <p className="mt-3 text-center text-xs text-muted">
      Questo mese: <span className="font-semibold text-text">{formatEuro(spent)}</span> spesi in{' '}
      {addiction.name.toLowerCase()}
    </p>
  )
}
