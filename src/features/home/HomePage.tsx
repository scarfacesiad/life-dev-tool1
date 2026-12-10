import { useSetting } from '@/db/settings'
import { formatDayLong } from '@/lib/dates'
import { DESKTOP_QUERY, useMediaQuery } from '@/lib/useMediaQuery'
import { useNow } from '@/lib/useNow'
import { useToday } from '@/lib/useToday'
import { useQuickAdd } from '@/app/QuickAdd'
import { QUICK_ITEMS } from '@/app/quickItems'
import { WeeklyBox } from '@/features/money/WeeklyBox'
import { useCheckinReminderDay } from '@/features/checkin/useReminder'
import { BackupBanner } from '@/features/impostazioni/dati/BackupBanner'
import {
  AddictionsCard,
  CheckinCard,
  EventsCard,
  FitnessCard,
  GoalsCard,
  MoneyCard,
  SleepCard,
  TodoCard,
} from './HomeCards'
import { greetingTitle } from './stats'

function Greeting({ today }: { today: string }) {
  const now = useNow(60_000)
  const { greetingName } = useSetting('general')
  const date = formatDayLong(today)
  return (
    <header className="mb-6 text-center md:mb-8 md:text-left">
      <h1 className="text-5xl leading-[1.02] font-semibold tracking-tight md:text-6xl">
        {greetingTitle(new Date(now).getHours(), greetingName)}
      </h1>
      <p className="mt-2 text-base text-muted">{date.charAt(0).toUpperCase() + date.slice(1)}</p>
    </header>
  )
}

/** Riga di azioni rapide (Workout/Meal/… dello Screen 1): un tap apre il form. */
function QuickActions() {
  const quick = useQuickAdd()
  return (
    <div
      className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 md:mx-0 md:grid md:grid-cols-7 md:overflow-visible md:px-0"
      aria-label="Inserimento rapido"
      role="group"
    >
      {QUICK_ITEMS.map((it) => (
        <button
          key={it.kind}
          type="button"
          onClick={() => quick.open(it.kind)}
          className="flex w-[4.5rem] shrink-0 flex-col items-center gap-2 rounded-full bg-surface-muted px-1 pt-2 pb-4 transition active:scale-95 md:w-auto md:min-w-0"
        >
          <span className="flex size-14 items-center justify-center rounded-full bg-surface text-text shadow-soft md:size-12 lg:size-14">
            <it.icon className="size-6" aria-hidden />
          </span>
          <span className="max-w-full truncate text-xs font-medium text-muted">{it.label}</span>
        </button>
      ))}
    </div>
  )
}

export default function HomePage() {
  const today = useToday()
  const desktop = useMediaQuery(DESKTOP_QUERY)
  const checkinDue = useCheckinReminderDay()
  const checkin = <CheckinCard today={today} dueDay={checkinDue} />

  if (!desktop)
    // Telefono: ordine fisso (decisione 10), il check-in in cima solo se è da fare
    return (
      <div className="grid gap-4">
        <Greeting today={today} />
        {checkinDue && checkin}
        <BackupBanner />
        <TodoCard today={today} />
        <QuickActions />
        <AddictionsCard today={today} />
        <FitnessCard today={today} />
        <SleepCard today={today} />
        <MoneyCard today={today} />
        <WeeklyBox navigable={false} />
        <GoalsCard today={today} />
        <EventsCard />
        {!checkinDue && checkin}
      </div>
    )

  // PC (Screen 1): saluto, to-do e azioni a sinistra; check-in e soldi della settimana a destra
  return (
    <>
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,22rem)] xl:grid-cols-[minmax(0,1fr)_minmax(0,26rem)]">
        <div className="grid content-start gap-5">
          <Greeting today={today} />
          <TodoCard today={today} />
          <QuickActions />
        </div>
        <div className="grid content-start gap-4 md:grid-cols-2 lg:grid-cols-1 lg:pt-16">
          <BackupBanner />
          {checkin}
          <WeeklyBox navigable={false} stacked />
        </div>
      </div>

      <h2 className="mt-10 mb-4 text-2xl font-semibold tracking-tight">Oggi in breve</h2>
      <div className="columns-1 gap-4 md:columns-2 2xl:columns-3 [&>*]:mb-4 [&>*]:break-inside-avoid">
        <AddictionsCard today={today} />
        <FitnessCard today={today} />
        <SleepCard today={today} />
        <MoneyCard today={today} />
        <GoalsCard today={today} />
        <EventsCard />
      </div>
    </>
  )
}
