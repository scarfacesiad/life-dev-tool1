import { useEffect, useRef } from 'react'
import { useSearchParams } from 'react-router-dom'
import { SegmentedControl } from '@/components/ui'
import { PageHeader } from '@/app/PageHeader'
import { AccountTab } from './account/AccountTab'
import { AspettoTab } from './aspetto/AspettoTab'
import { CategorieTab } from './categorie/CategorieTab'
import { CheckinTab } from './checkin/CheckinTab'
import { DatiTab } from './dati/DatiTab'
import { GeneraleTab } from './generale/GeneraleTab'

type Tab = 'generale' | 'account' | 'checkin' | 'categorie' | 'aspetto' | 'dati'

const TABS: { value: Tab; label: string; subtitle: string }[] = [
  { value: 'generale', label: 'Generale', subtitle: 'Saluto, giornata, sonno, calendario e app' },
  { value: 'account', label: 'Account', subtitle: 'Accesso e dati su PC e telefono' },
  { value: 'checkin', label: 'Check-in', subtitle: 'Orario, notifica e domande del check-in' },
  {
    value: 'categorie',
    label: 'Categorie',
    subtitle: 'Categorie di Money e Calendario, dipendenze',
  },
  { value: 'aspetto', label: 'Aspetto', subtitle: 'Modalità, temi e colori' },
  { value: 'dati', label: 'Dati', subtitle: 'Backup, importazione e cancellazione' },
]

export default function ImpostazioniPage() {
  const [params, setParams] = useSearchParams()
  const tab = TABS.find((t) => t.value === params.get('tab')) ?? TABS[0]
  const stripRef = useRef<HTMLDivElement>(null)

  // su telefono le tab scorrono: quella attiva deve restare visibile (es. aprendo ?tab=dati)
  useEffect(() => {
    stripRef.current
      ?.querySelector<HTMLElement>('[aria-selected="true"]')
      ?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' })
  }, [tab.value])

  return (
    <>
      <PageHeader title="Impostazioni" subtitle={tab.subtitle} />
      <div ref={stripRef} className="-mx-4 mb-6 overflow-x-auto px-4 md:mx-0 md:px-0">
        <SegmentedControl<Tab>
          ariaLabel="Sezione delle impostazioni"
          className="min-w-full sm:min-w-0"
          value={tab.value}
          onChange={(t) => setParams(t === 'generale' ? {} : { tab: t }, { replace: true })}
          options={TABS.map((t) => ({ value: t.value, label: t.label }))}
        />
      </div>
      {tab.value === 'generale' && <GeneraleTab />}
      {tab.value === 'account' && <AccountTab />}
      {tab.value === 'checkin' && <CheckinTab />}
      {tab.value === 'categorie' && <CategorieTab />}
      {tab.value === 'aspetto' && <AspettoTab />}
      {tab.value === 'dati' && <DatiTab />}
    </>
  )
}
