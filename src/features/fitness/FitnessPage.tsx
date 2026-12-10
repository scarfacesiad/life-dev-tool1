import { useCallback } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Apple, Footprints, Scale } from 'lucide-react'
import { EmptyState, SegmentedControl } from '@/components/ui'
import { PageHeader } from '@/app/PageHeader'
import { SchedaTab } from './scheda/SchedaTab'
import { WorkoutMode } from './scheda/WorkoutMode'

type Tab = 'scheda' | 'corsa' | 'alimentazione' | 'peso'

const TABS: Array<{ value: Tab; label: string }> = [
  { value: 'scheda', label: 'Scheda' },
  { value: 'corsa', label: 'Corsa' },
  { value: 'alimentazione', label: 'Alimentazione' },
  { value: 'peso', label: 'Peso' },
]

const SOON: Record<
  Exclude<Tab, 'scheda'>,
  { icon: React.ReactNode; title: string; text: string }
> = {
  corsa: {
    icon: <Footprints className="size-7" />,
    title: 'Corsa in arrivo',
    text: 'Corse con km, durata e passo, classifiche e grafici dei km.',
  },
  alimentazione: {
    icon: <Apple className="size-7" />,
    title: 'Alimentazione in arrivo',
    text: 'Fabbisogno calorico, diario dei pasti e alimenti salvati.',
  },
  peso: {
    icon: <Scale className="size-7" />,
    title: 'Peso e obiettivi in arrivo',
    text: 'Grafico del peso con obiettivo e media mobile, obiettivi fitness.',
  },
}

export default function FitnessPage() {
  const [params, setParams] = useSearchParams()
  const raw = params.get('tab')
  const tab: Tab = TABS.some((t) => t.value === raw) ? (raw as Tab) : 'scheda'
  const sessionId = params.get('sessione')

  const openSession = useCallback(
    (id: string) => setParams({ ...(tab !== 'scheda' && { tab }), sessione: id }),
    [setParams, tab],
  )
  const closeSession = useCallback(() => {
    // aperta da questa pagina → indietro, così il "back" del telefono resta coerente
    if (window.history.state?.idx > 0) window.history.back()
    else setParams(tab === 'scheda' ? {} : { tab }, { replace: true })
  }, [setParams, tab])

  return (
    <>
      <PageHeader title="Fitness" />
      <SegmentedControl<Tab>
        ariaLabel="Sotto-sezione"
        className="mb-6 w-full overflow-x-auto sm:w-auto"
        value={tab}
        onChange={(t) => setParams(t === 'scheda' ? {} : { tab: t }, { replace: true })}
        options={TABS}
      />
      {tab === 'scheda' ? (
        <SchedaTab onOpenSession={openSession} />
      ) : (
        <EmptyState icon={SOON[tab].icon} title={SOON[tab].title} description={SOON[tab].text} />
      )}
      {sessionId && <WorkoutMode sessionId={sessionId} onClose={closeSession} />}
    </>
  )
}
