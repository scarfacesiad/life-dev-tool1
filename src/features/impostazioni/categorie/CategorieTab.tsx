import { useState } from 'react'
import { Archive, ArchiveRestore, Pencil, Plus, Trash2 } from 'lucide-react'
import {
  Badge,
  Button,
  Card,
  CardHeader,
  ColorPicker,
  ConfirmDialog,
  IconButton,
  Menu,
  Sheet,
  TextField,
  useToast,
} from '@/components/ui'
import { useSetting } from '@/db/settings'
import type { Addiction, CalendarCategory, ID, MoneyCategory, TransactionType } from '@/db/types'
import { useCalendarCategories } from '@/features/calendario/api'
import { useMoneyCategories } from '@/features/money/api'
import { AddictionForm } from '@/features/personale/dipendenze/AddictionForm'
import {
  deleteAddiction,
  reorderAddictions,
  setArchived,
  useAddictions,
  useArchivedAddictions,
} from '@/features/personale/dipendenze/api'
import { SortableList } from '../SortableList'
import {
  deleteCalendarCategory,
  deleteMoneyCategory,
  DuplicateNameError,
  reorderCalendarCategories,
  reorderMoneyCategories,
  saveCalendarCategory,
  saveMoneyCategory,
  setMoneyCategoryArchived,
  suggestCalendarColor,
  suggestMoneyColor,
  useCalendarCategoryUsage,
  useMoneyCategoryUsage,
} from './api'

export function CategorieTab() {
  return (
    <div className="grid grid-cols-1 gap-4 md:gap-5 lg:grid-cols-2 lg:items-start">
      <MoneyCategories type="expense" />
      <MoneyCategories type="income" />
      <CalendarCategories />
      <Addictions />
    </div>
  )
}

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`

function Dot({ color, emoji }: { color: string; emoji?: string }) {
  return (
    <span
      className="flex size-9 shrink-0 items-center justify-center rounded-full text-base"
      style={{ background: color }}
      aria-hidden
    >
      {emoji}
    </span>
  )
}

function RowButton({
  onClick,
  title,
  subtitle,
  children,
}: {
  onClick: () => void
  title: string
  subtitle?: React.ReactNode
  children?: React.ReactNode
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex min-w-0 flex-1 items-center gap-3 py-2 text-left"
    >
      {children}
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-semibold">{title}</span>
        {subtitle && <span className="block truncate text-xs text-muted">{subtitle}</span>}
      </span>
    </button>
  )
}

// ---------- Modifica (nome, emoji, colore) ----------

interface EditValue {
  name: string
  emoji: string
  color: string
}

function EditSheet({
  open,
  title,
  initial,
  withEmoji,
  onClose,
  onSave,
}: {
  open: boolean
  title: string
  initial: EditValue
  withEmoji: boolean
  onClose: () => void
  onSave: (v: EditValue) => Promise<void>
}) {
  return (
    <Sheet open={open} onClose={onClose} title={title} size="sm">
      {open && (
        <EditBody
          key={title + initial.name}
          initial={initial}
          withEmoji={withEmoji}
          onSave={onSave}
        />
      )}
    </Sheet>
  )
}

function EditBody({
  initial,
  withEmoji,
  onSave,
}: {
  initial: EditValue
  withEmoji: boolean
  onSave: (v: EditValue) => Promise<void>
}) {
  const [v, setV] = useState(initial)
  const [error, setError] = useState<string | null>(null)
  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!v.name.trim()) return setError('Inserisci un nome')
    try {
      await onSave(v)
    } catch (err) {
      setError(
        err instanceof DuplicateNameError
          ? 'Esiste già una categoria con questo nome'
          : 'Errore nel salvataggio',
      )
    }
  }
  return (
    <form onSubmit={submit} className="grid gap-4">
      <div className="flex items-end gap-2">
        {withEmoji && (
          <label className="flex flex-col gap-1.5">
            <span className="text-sm font-medium text-muted">Icona</span>
            <input
              aria-label="Emoji"
              value={v.emoji}
              onChange={(e) => setV({ ...v, emoji: [...e.target.value].slice(-1)[0] ?? '' })}
              className="size-11 rounded-2xl border border-border bg-surface text-center text-xl outline-none focus:border-accent"
            />
          </label>
        )}
        <TextField
          className="flex-1"
          label="Nome"
          value={v.name}
          maxLength={40}
          autoFocus
          error={error ?? undefined}
          onChange={(e) => {
            setV({ ...v, name: e.target.value })
            setError(null)
          }}
        />
      </div>
      <ColorPicker value={v.color} onChange={(color) => setV({ ...v, color })} />
      <Button type="submit" block size="lg">
        Salva
      </Button>
    </form>
  )
}

// ---------- Eliminazione con spostamento ----------

interface DeleteTarget {
  id: ID
  name: string
  color: string
  emoji?: string
}

/**
 * Eliminare una categoria usata chiede dove spostare i dati: una delle altre categorie
 * (o, per il calendario, "nessuna categoria").
 */
function DeleteSheet({
  item,
  onClose,
  ...rest
}: {
  item: DeleteTarget | null
  used: number
  usedLabel: string
  others: DeleteTarget[]
  allowNone?: boolean
  archiveInstead?: () => void
  onClose: () => void
  onDelete: (moveTo: ID | null) => void
}) {
  return (
    <Sheet
      open={item != null}
      onClose={onClose}
      title={item ? `Eliminare "${item.name}"?` : ''}
      size="sm"
      placement="center"
    >
      {item && <DeleteBody key={item.id} onClose={onClose} {...rest} />}
    </Sheet>
  )
}

function DeleteBody({
  used,
  usedLabel,
  others,
  allowNone,
  archiveInstead,
  onClose,
  onDelete,
}: {
  used: number
  usedLabel: string
  others: DeleteTarget[]
  allowNone?: boolean
  archiveInstead?: () => void
  onClose: () => void
  onDelete: (moveTo: ID | null) => void
}) {
  // undefined = non ancora scelto; null = "nessuna categoria"
  const [target, setTarget] = useState<ID | null | undefined>(undefined)
  const needsTarget = used > 0
  const ready = !needsTarget || target !== undefined
  return (
    <div className="grid gap-4">
      {needsTarget ? (
        <>
          <p className="text-sm text-muted">È usata da {usedLabel}. Scegli dove spostarli:</p>
          <div className="flex flex-wrap gap-2">
            {others.map((o) => (
              <button
                key={o.id}
                type="button"
                aria-pressed={target === o.id}
                onClick={() => setTarget(o.id)}
                className="flex min-h-10 items-center gap-1.5 rounded-full bg-surface-muted px-3.5 text-sm font-medium transition aria-pressed:text-white"
                style={target === o.id ? { background: o.color } : undefined}
              >
                {o.emoji && <span aria-hidden>{o.emoji}</span>}
                {o.name}
              </button>
            ))}
            {allowNone && (
              <button
                type="button"
                aria-pressed={target === null}
                onClick={() => setTarget(null)}
                className="min-h-10 rounded-full bg-surface-muted px-3.5 text-sm font-medium aria-pressed:bg-text aria-pressed:text-bg"
              >
                Nessuna categoria
              </button>
            )}
          </div>
          {archiveInstead && (
            <p className="text-xs text-muted">
              Oppure{' '}
              <button
                type="button"
                className="font-semibold text-accent underline"
                onClick={archiveInstead}
              >
                archiviala
              </button>
              : i movimenti restano dove sono e la categoria non compare più nei form.
            </p>
          )}
        </>
      ) : (
        <p className="text-sm text-muted">
          Non è usata da nessun dato. Potrai annullare subito dopo.
        </p>
      )}
      <div className="flex gap-3">
        <Button variant="secondary" className="flex-1" onClick={onClose}>
          Annulla
        </Button>
        <Button
          variant="danger"
          className="flex-1"
          disabled={!ready}
          onClick={() => onDelete(target ?? null)}
        >
          {needsTarget ? 'Sposta ed elimina' : 'Elimina'}
        </Button>
      </div>
    </div>
  )
}

// ---------- Money ----------

function MoneyCategories({ type }: { type: TransactionType }) {
  const all = useMoneyCategories(true)
  const usage = useMoneyCategoryUsage()
  const toast = useToast()
  const [editing, setEditing] = useState<MoneyCategory | 'new' | null>(null)
  const [deleting, setDeleting] = useState<MoneyCategory | null>(null)
  const list = all.filter((c) => c.type === type)
  const active = list.filter((c) => !c.archived)
  const archived = list.filter((c) => c.archived)
  const isExpense = type === 'expense'
  const noun = isExpense ? 'categoria' : 'fonte'

  const archive = async (c: MoneyCategory) => {
    await setMoneyCategoryArchived(c, true)
    setDeleting(null)
    toast.show(`"${c.name}" archiviata`, {
      action: { label: 'Annulla', onClick: () => void setMoneyCategoryArchived(c, false) },
    })
  }

  return (
    <Card>
      <CardHeader
        title={isExpense ? 'Categorie di spesa' : 'Fonti di entrata'}
        subtitle={isExpense ? 'Money → uscite' : 'Money → entrate'}
        action={
          <Button
            size="sm"
            variant="secondary"
            icon={<Plus className="size-4" />}
            onClick={() => setEditing('new')}
          >
            Nuova
          </Button>
        }
      />
      <SortableList
        items={active}
        onReorder={(ids) => void reorderMoneyCategories(ids)}
        itemLabel={(c) => c.name}
        renderItem={(c) => (
          <>
            <RowButton
              onClick={() => setEditing(c)}
              title={c.name}
              subtitle={usage[c.id] ? plural(usage[c.id], 'movimento', 'movimenti') : 'Non usata'}
            >
              <Dot color={c.color} emoji={c.emoji} />
            </RowButton>
            <Menu
              label={`Azioni: ${c.name}`}
              items={[
                {
                  label: 'Modifica',
                  icon: <Pencil className="size-4" />,
                  onSelect: () => setEditing(c),
                },
                {
                  label: 'Archivia',
                  icon: <Archive className="size-4" />,
                  onSelect: () => void archive(c),
                },
                {
                  label: 'Elimina',
                  icon: <Trash2 className="size-4" />,
                  danger: true,
                  onSelect: () => setDeleting(c),
                },
              ]}
            />
          </>
        )}
      />
      {archived.length > 0 && (
        <details className="mt-3">
          <summary className="cursor-pointer text-sm font-semibold text-muted">
            Archiviate ({archived.length})
          </summary>
          <ul className="mt-2 grid gap-1.5">
            {archived.map((c) => (
              <li
                key={c.id}
                className="flex min-h-12 items-center gap-3 rounded-2xl bg-surface-muted px-3"
              >
                <Dot color={c.color} emoji={c.emoji} />
                <span className="min-w-0 flex-1 truncate text-sm">{c.name}</span>
                <IconButton
                  label={`Ripristina ${c.name}`}
                  variant="ghost"
                  size="sm"
                  onClick={() => setMoneyCategoryArchived(c, false)}
                >
                  <ArchiveRestore className="size-4" />
                </IconButton>
                <IconButton
                  label={`Elimina ${c.name}`}
                  variant="ghost"
                  size="sm"
                  onClick={() => setDeleting(c)}
                >
                  <Trash2 className="size-4 text-danger" />
                </IconButton>
              </li>
            ))}
          </ul>
        </details>
      )}

      <EditSheet
        open={editing != null}
        title={editing === 'new' ? `Nuova ${noun}` : `Modifica ${noun}`}
        withEmoji
        initial={
          editing && editing !== 'new'
            ? { name: editing.name, emoji: editing.emoji, color: editing.color }
            : { name: '', emoji: '', color: suggestMoneyColor(all, type) }
        }
        onClose={() => setEditing(null)}
        onSave={async (v) => {
          await saveMoneyCategory(type, v, editing && editing !== 'new' ? editing : undefined)
          setEditing(null)
        }}
      />
      <DeleteSheet
        item={deleting}
        used={deleting ? (usage[deleting.id] ?? 0) : 0}
        usedLabel={
          deleting
            ? plural(usage[deleting.id] ?? 0, 'movimento', 'movimenti (anche ricorrenti)')
            : ''
        }
        others={active.filter((c) => c.id !== deleting?.id)}
        archiveInstead={deleting && !deleting.archived ? () => void archive(deleting) : undefined}
        onClose={() => setDeleting(null)}
        onDelete={async (moveTo) => {
          const c = deleting!
          setDeleting(null)
          const undo = await deleteMoneyCategory(c, moveTo)
          toast.show(`"${c.name}" eliminata`, {
            action: { label: 'Annulla', onClick: () => void undo() },
          })
        }}
      />
    </Card>
  )
}

// ---------- Calendario ----------

function CalendarCategories() {
  const list = useCalendarCategories()
  const usage = useCalendarCategoryUsage()
  const { defaultCategoryId } = useSetting('calendar')
  const toast = useToast()
  const [editing, setEditing] = useState<CalendarCategory | 'new' | null>(null)
  const [deleting, setDeleting] = useState<CalendarCategory | null>(null)

  return (
    <Card>
      <CardHeader
        title="Categorie del calendario"
        subtitle="Colori degli eventi"
        action={
          <Button
            size="sm"
            variant="secondary"
            icon={<Plus className="size-4" />}
            onClick={() => setEditing('new')}
          >
            Nuova
          </Button>
        }
      />
      <SortableList
        items={list}
        onReorder={(ids) => void reorderCalendarCategories(ids)}
        itemLabel={(c) => c.name}
        renderItem={(c) => (
          <>
            <RowButton
              onClick={() => setEditing(c)}
              title={c.name}
              subtitle={usage[c.id] ? plural(usage[c.id], 'evento', 'eventi') : 'Nessun evento'}
            >
              <Dot color={c.color} />
            </RowButton>
            {c.id === defaultCategoryId && <Badge token="calendario">Predefinita</Badge>}
            <Menu
              label={`Azioni: ${c.name}`}
              items={[
                {
                  label: 'Modifica',
                  icon: <Pencil className="size-4" />,
                  onSelect: () => setEditing(c),
                },
                {
                  label: 'Elimina',
                  icon: <Trash2 className="size-4" />,
                  danger: true,
                  onSelect: () => setDeleting(c),
                },
              ]}
            />
          </>
        )}
      />
      {list.length === 0 && (
        <p className="text-sm text-muted">Nessuna categoria: gli eventi saranno tutti blu.</p>
      )}

      <EditSheet
        open={editing != null}
        title={editing === 'new' ? 'Nuova categoria' : 'Modifica categoria'}
        withEmoji={false}
        initial={
          editing && editing !== 'new'
            ? { name: editing.name, emoji: '', color: editing.color }
            : { name: '', emoji: '', color: suggestCalendarColor(list) }
        }
        onClose={() => setEditing(null)}
        onSave={async (v) => {
          await saveCalendarCategory(v, editing && editing !== 'new' ? editing : undefined)
          setEditing(null)
        }}
      />
      <DeleteSheet
        item={deleting}
        used={deleting ? (usage[deleting.id] ?? 0) : 0}
        usedLabel={deleting ? plural(usage[deleting.id] ?? 0, 'evento', 'eventi') : ''}
        others={list.filter((c) => c.id !== deleting?.id)}
        allowNone
        onClose={() => setDeleting(null)}
        onDelete={async (moveTo) => {
          const c = deleting!
          setDeleting(null)
          const undo = await deleteCalendarCategory(c, moveTo)
          toast.show(`"${c.name}" eliminata`, {
            action: { label: 'Annulla', onClick: () => void undo() },
          })
        }}
      />
    </Card>
  )
}

// ---------- Dipendenze ----------

function Addictions() {
  const active = useAddictions()
  const archived = useArchivedAddictions()
  const toast = useToast()
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<Addiction | undefined>()
  const [toDelete, setToDelete] = useState<Addiction | null>(null)

  const open = (a?: Addiction) => {
    setEditing(a)
    setFormOpen(true)
  }
  const describe = (a: Addiction) =>
    `${a.kind === 'count' ? 'Conteggio' : 'Tempo'}${
      a.dailyLimit != null ? ` · limite ${a.dailyLimit} ${a.kind === 'count' ? 'pz' : 'min'}` : ''
    }`

  return (
    <Card>
      <CardHeader
        title="Dipendenze"
        subtitle="L'ordine vale anche in Personale e in Home"
        action={
          <Button
            size="sm"
            variant="secondary"
            icon={<Plus className="size-4" />}
            onClick={() => open()}
          >
            Nuova
          </Button>
        }
      />
      <SortableList
        items={active}
        onReorder={(ids) => void reorderAddictions(ids)}
        itemLabel={(a) => a.name}
        renderItem={(a) => (
          <>
            <RowButton onClick={() => open(a)} title={a.name} subtitle={describe(a)}>
              <Dot color={a.color} emoji={a.emoji} />
            </RowButton>
            <Menu
              label={`Azioni: ${a.name}`}
              items={[
                { label: 'Modifica', icon: <Pencil className="size-4" />, onSelect: () => open(a) },
                {
                  label: 'Archivia',
                  icon: <Archive className="size-4" />,
                  onSelect: async () => {
                    await setArchived(a, true)
                    toast.show(`"${a.name}" archiviata`, {
                      action: { label: 'Annulla', onClick: () => void setArchived(a, false) },
                    })
                  },
                },
                {
                  label: 'Elimina',
                  icon: <Trash2 className="size-4" />,
                  danger: true,
                  onSelect: () => setToDelete(a),
                },
              ]}
            />
          </>
        )}
      />
      {active.length === 0 && <p className="text-sm text-muted">Nessuna dipendenza attiva.</p>}
      {archived.length > 0 && (
        <details className="mt-3">
          <summary className="cursor-pointer text-sm font-semibold text-muted">
            Archiviate ({archived.length})
          </summary>
          <ul className="mt-2 grid gap-1.5">
            {archived.map((a) => (
              <li
                key={a.id}
                className="flex min-h-12 items-center gap-3 rounded-2xl bg-surface-muted px-3"
              >
                <Dot color={a.color} emoji={a.emoji} />
                <span className="min-w-0 flex-1 truncate text-sm">{a.name}</span>
                <IconButton
                  label={`Ripristina ${a.name}`}
                  variant="ghost"
                  size="sm"
                  onClick={() => setArchived(a, false)}
                >
                  <ArchiveRestore className="size-4" />
                </IconButton>
                <IconButton
                  label={`Elimina ${a.name}`}
                  variant="ghost"
                  size="sm"
                  onClick={() => setToDelete(a)}
                >
                  <Trash2 className="size-4 text-danger" />
                </IconButton>
              </li>
            ))}
          </ul>
        </details>
      )}

      <AddictionForm open={formOpen} onClose={() => setFormOpen(false)} addiction={editing} />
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
    </Card>
  )
}
