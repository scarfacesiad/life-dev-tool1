import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { MonthNavigator, SegmentedControl } from '@/components/ui'
import { PageHeader } from '@/app/PageHeader'
import { monthOfDay } from '@/lib/dates'
import { useToday } from '@/lib/useToday'
import { MovimentiTab } from './MovimentiTab'
import { OverviewTab } from './OverviewTab'
import { RecurringDueBanner } from './Recurring'
import { WeeklyBox } from './WeeklyBox'

type Tab = 'panoramica' | 'movimenti'

export default function MoneyPage() {
  const today = useToday()
  const [params, setParams] = useSearchParams()
  const tab: Tab = params.get('tab') === 'movimenti' ? 'movimenti' : 'panoramica'
  const [month, setMonth] = useState(() => monthOfDay(today))

  return (
    <>
      <PageHeader title="Money" />
      <SegmentedControl<Tab>
        ariaLabel="Sotto-sezione"
        className="mb-6 w-full sm:w-auto"
        value={tab}
        onChange={(t) => setParams(t === 'panoramica' ? {} : { tab: t }, { replace: true })}
        options={[
          { value: 'panoramica', label: 'Panoramica' },
          { value: 'movimenti', label: 'Movimenti' },
        ]}
      />
      <RecurringDueBanner />
      {tab === 'panoramica' ? (
        <>
          <WeeklyBox className="mb-6" />
          <MonthNavigator
            month={month}
            current={monthOfDay(today)}
            onChange={setMonth}
            className="mb-4"
          />
          <OverviewTab month={month} today={today} />
        </>
      ) : (
        <MovimentiTab month={month} onMonthChange={setMonth} />
      )}
    </>
  )
}
