import { useState } from 'react'
import { Button, Sheet, TextField } from '@/components/ui'
import type { Addiction } from '@/db/types'
import { addEvent } from './api'

const QUICK = [5, 15, 30, 45, 60, 90, 120]

export function AddMinutesSheet({ addiction, onClose }: { addiction: Addiction | null; onClose: () => void }) {
  const [custom, setCustom] = useState('')
  if (!addiction) return null

  const save = async (minutes: number) => {
    if (minutes <= 0) return
    await addEvent(addiction.id, Math.round(minutes), new Date(), 'manual')
    setCustom('')
    onClose()
  }

  const h = custom.includes(':')
    ? custom.split(':').map(Number).reduce((hh, mm) => hh * 60 + mm)
    : Number(custom.replace(',', '.'))

  return (
    <Sheet open onClose={onClose} title={`${addiction.emoji} Aggiungi tempo`} size="sm">
      <div className="grid grid-cols-4 gap-2">
        {QUICK.map((m) => (
          <Button key={m} variant="light" onClick={() => save(m)}>
            {m >= 60 ? `${m / 60}h` : `${m}m`}
          </Button>
        ))}
      </div>
      <form
        className="mt-4 flex items-end gap-3"
        onSubmit={(e) => {
          e.preventDefault()
          save(h)
        }}
      >
        <TextField
          className="flex-1"
          label="Minuti (o ore:minuti)"
          inputMode="numeric"
          placeholder="Es. 40 oppure 1:20"
          value={custom}
          onChange={(e) => setCustom(e.target.value)}
        />
        <Button type="submit" disabled={!(h > 0)}>
          Aggiungi
        </Button>
      </form>
    </Sheet>
  )
}
