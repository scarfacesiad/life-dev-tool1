import { useState } from 'react'
import { AppWindow, CalendarDays, Clock4, Hand, Moon } from 'lucide-react'
import { Card, CardHeader, Select, Switch, TextField } from '@/components/ui'
import { setSetting, useSetting, useSettingMaybe } from '@/db/settings'
import { useCalendarCategories } from '@/features/calendario/api'
import { greetingTitle } from '@/features/home/stats'
import { SleepTargetsFields } from '@/features/sonno/NightForm'
import { useNow } from '@/lib/useNow'
import { AppCard } from './AppCard'

/** Ore proposte come fine della giornata (00:00–06:00). */
const DAY_END_OPTIONS = [0, 1, 2, 3, 4, 5, 6]

function SectionIcon({ children, token }: { children: React.ReactNode; token: string }) {
  return (
    <span
      className="flex size-10 items-center justify-center rounded-full"
      style={{
        background: `color-mix(in srgb, var(--ul-${token}) 15%, transparent)`,
        color: `var(--ul-${token})`,
      }}
    >
      {children}
    </span>
  )
}

export function GeneraleTab() {
  const general = useSettingMaybe('general')
  return (
    <div className="grid grid-cols-1 gap-4 md:gap-5 lg:grid-cols-2 lg:items-start">
      <Card>
        <CardHeader
          icon={
            <SectionIcon token="accent">
              <Hand className="size-5" />
            </SectionIcon>
          }
          title="Saluto"
          subtitle="Il nome che compare nel titolo della Home."
        />
        {general && <GreetingField initial={general.greetingName} />}
      </Card>

      <Card>
        <CardHeader
          icon={
            <SectionIcon token="personale">
              <Clock4 className="size-5" />
            </SectionIcon>
          }
          title="Fine della giornata"
          subtitle="Quello che registri prima di quest'ora conta per il giorno prima."
        />
        <Select
          label="La giornata finisce alle"
          value={general?.dayEndHour ?? 4}
          onChange={(e) => setSetting('general', { dayEndHour: Number(e.target.value) })}
          hint="Vale per dipendenze, to-do, check-in e alimentazione. I dati già salvati restano nel loro giorno."
        >
          {DAY_END_OPTIONS.map((h) => (
            <option key={h} value={h}>
              {String(h).padStart(2, '0')}:00{h === 0 ? ' (mezzanotte)' : ''}
              {h === 4 ? ' (consigliato)' : ''}
            </option>
          ))}
        </Select>
      </Card>

      <Card>
        <CardHeader
          icon={
            <SectionIcon token="sonno">
              <Moon className="size-5" />
            </SectionIcon>
          }
          title="Obiettivi di sonno"
          subtitle="Usati nei grafici e nel calcolo di regolarità e debito di sonno."
        />
        <SleepTargetsFields />
      </Card>

      <CalendarSettings />

      <AppCard
        icon={
          <SectionIcon token="calendario">
            <AppWindow className="size-5" />
          </SectionIcon>
        }
      />
    </div>
  )
}

function GreetingField({ initial }: { initial: string }) {
  const [name, setName] = useState(initial)
  const now = useNow(60_000)
  const save = () => {
    if (name.trim() !== initial.trim()) void setSetting('general', { greetingName: name.trim() })
  }
  return (
    <div className="grid gap-3">
      <TextField
        label="Il tuo nome (facoltativo)"
        value={name}
        maxLength={30}
        placeholder="Es. Marco"
        autoComplete="given-name"
        onChange={(e) => setName(e.target.value)}
        onBlur={save}
        onKeyDown={(e) => e.key === 'Enter' && (e.currentTarget.blur(), save())}
      />
      <p className="rounded-2xl bg-surface-muted px-4 py-3 text-sm">
        <span className="text-muted">Anteprima: </span>
        <span className="font-semibold">{greetingTitle(new Date(now).getHours(), name)}</span>
      </p>
    </div>
  )
}

function CalendarSettings() {
  const cal = useSetting('calendar')
  const categories = useCalendarCategories()
  const current = categories.some((c) => c.id === cal.defaultCategoryId)
    ? cal.defaultCategoryId!
    : ''
  return (
    <Card>
      <CardHeader
        icon={
          <SectionIcon token="calendario">
            <CalendarDays className="size-5" />
          </SectionIcon>
        }
        title="Calendario"
      />
      <div className="grid gap-3">
        <Select
          label="Categoria predefinita dei nuovi eventi"
          value={current}
          onChange={(e) => setSetting('calendar', { defaultCategoryId: e.target.value || null })}
          hint="Usata anche per le to-do pianificate."
        >
          <option value="">Nessuna categoria</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </Select>
        <Switch
          label="Aggiungi sempre gli allenamenti finiti al calendario"
          checked={cal.addWorkoutsAutomatically}
          onChange={(v) => setSetting('calendar', { addWorkoutsAutomatically: v })}
        />
      </div>
    </Card>
  )
}
