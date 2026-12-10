import { Hammer } from 'lucide-react'
import { Card, EmptyState } from '@/components/ui'
import { PageHeader } from '@/app/PageHeader'
import { CheckinBanner } from '@/features/checkin/CheckinReminder'

/** Home provvisoria: la dashboard arriva nel Blocco 20. Intanto mostra il banner del check-in. */
export default function HomePage() {
  return (
    <>
      <PageHeader title="Home" />
      <CheckinBanner className="mb-4" />
      <Card padded={false}>
        <EmptyState
          icon={<Hammer className="size-7" />}
          title="Sezione in costruzione"
          description="La dashboard arriva nei prossimi blocchi del piano."
        />
      </Card>
    </>
  )
}
