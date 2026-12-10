import { PageHeader } from '@/app/PageHeader'
import { AspettoTab } from './aspetto/AspettoTab'

/** Impostazioni. Per ora solo "Aspetto"; dati, categorie e backup arrivano nel Blocco 22. */
export default function ImpostazioniPage() {
  return (
    <>
      <PageHeader title="Impostazioni" subtitle="Aspetto e personalizzazione" />
      <AspettoTab />
    </>
  )
}
