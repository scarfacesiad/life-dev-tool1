import { Hammer } from 'lucide-react'
import { Card, EmptyState } from '@/components/ui'
import { PageHeader } from './PageHeader'

export function SectionPlaceholder({ title }: { title: string }) {
  return (
    <>
      <PageHeader title={title} />
      <Card padded={false}>
        <EmptyState
          icon={<Hammer className="size-7" />}
          title="Sezione in costruzione"
          description="Questa sezione arriva nei prossimi blocchi del piano."
        />
      </Card>
    </>
  )
}
