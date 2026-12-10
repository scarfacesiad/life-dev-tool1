import { useState } from 'react'
import { Card, CardHeader, ColorPicker, Sheet } from '@/components/ui'
import { repos } from '@/db/repo'
import { useCalendarCategories } from '@/features/calendario/api'
import { useMoneyCategories } from '@/features/money/api'
import { useAddictions } from '@/features/personale/dipendenze/api'

type Kind = 'money' | 'calendar' | 'addiction'

interface Item {
  kind: Kind
  id: string
  name: string
  emoji?: string
  color: string
}

const save = (it: Item, color: string) => {
  if (it.kind === 'money') return repos.moneyCategories.update(it.id, { color })
  if (it.kind === 'calendar') return repos.calendarCategories.update(it.id, { color })
  return repos.addictions.update(it.id, { color })
}

/**
 * Colori di categorie e dipendenze. Sono colori scelti a mano salvati nel record
 * (uguali in chiaro e in scuro); qui si cambia solo il colore: la gestione completa
 * (nomi, nuove categorie) è nel Blocco 22.
 */
export function CategoryColors() {
  const money = useMoneyCategories()
  const calendar = useCalendarCategories()
  const addictions = useAddictions()
  const [editing, setEditing] = useState<Item | null>(null)

  const groups: { title: string; items: Item[] }[] = [
    {
      title: 'Uscite',
      items: money
        .filter((c) => c.type === 'expense')
        .map((c) => ({ kind: 'money', id: c.id, name: c.name, emoji: c.emoji, color: c.color })),
    },
    {
      title: 'Entrate',
      items: money
        .filter((c) => c.type === 'income')
        .map((c) => ({ kind: 'money', id: c.id, name: c.name, emoji: c.emoji, color: c.color })),
    },
    {
      title: 'Calendario',
      items: calendar.map((c) => ({ kind: 'calendar', id: c.id, name: c.name, color: c.color })),
    },
    {
      title: 'Dipendenze',
      items: addictions.map((a) => ({
        kind: 'addiction',
        id: a.id,
        name: a.name,
        emoji: a.emoji,
        color: a.color,
      })),
    },
  ]

  return (
    <Card>
      <CardHeader
        title="Colori delle categorie"
        subtitle="Usati in grafici, eventi e card. Valgono sia in chiaro sia in scuro."
      />
      <div className="flex flex-col gap-4">
        {groups
          .filter((g) => g.items.length > 0)
          .map((g) => (
            <section key={g.title}>
              <h4 className="mb-2 text-xs font-semibold tracking-wide text-muted uppercase">
                {g.title}
              </h4>
              <div className="flex flex-wrap gap-2">
                {g.items.map((it) => (
                  <button
                    key={it.id}
                    type="button"
                    onClick={() => setEditing(it)}
                    aria-label={`Colore di ${it.name}`}
                    className="flex min-h-11 items-center gap-2 rounded-full bg-surface-muted py-1.5 pr-3.5 pl-1.5 text-sm transition hover:brightness-95 active:scale-95"
                  >
                    <span
                      className="flex size-8 items-center justify-center rounded-full text-sm"
                      style={{ background: it.color }}
                      aria-hidden
                    >
                      {it.emoji}
                    </span>
                    {it.name}
                  </button>
                ))}
              </div>
            </section>
          ))}
      </div>

      <Sheet
        open={editing != null}
        onClose={() => setEditing(null)}
        title={editing ? editing.name : ''}
        size="sm"
      >
        {editing && (
          <ColorPicker
            label="Colore"
            value={editing.color}
            onChange={(color) => {
              setEditing({ ...editing, color })
              void save(editing, color)
            }}
          />
        )}
      </Sheet>
    </Card>
  )
}
