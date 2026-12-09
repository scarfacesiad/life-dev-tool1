import { useSearchParams } from 'react-router-dom'
import { SegmentedControl } from '@/components/ui'
import { PageHeader } from '@/app/PageHeader'
import { SectionPlaceholder } from '@/app/SectionPlaceholder'
import { DipendenzeTab } from './dipendenze/DipendenzeTab'

type Tab = 'dipendenze' | 'todo'

export default function PersonalePage() {
  const [params, setParams] = useSearchParams()
  const tab: Tab = params.get('tab') === 'todo' ? 'todo' : 'dipendenze'

  return (
    <>
      <PageHeader title="Personale" />
      <SegmentedControl<Tab>
        ariaLabel="Sotto-sezione"
        className="mb-6 w-full sm:w-auto"
        value={tab}
        onChange={(t) => setParams(t === 'dipendenze' ? {} : { tab: t }, { replace: true })}
        options={[
          { value: 'dipendenze', label: 'Dipendenze' },
          { value: 'todo', label: 'To-do' },
        ]}
      />
      {tab === 'dipendenze' ? <DipendenzeTab /> : <SectionPlaceholder title="" />}
    </>
  )
}
