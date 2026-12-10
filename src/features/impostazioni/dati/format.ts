import { format } from 'date-fns'

export const formatDateTime = (iso: string) => format(new Date(iso), "dd/MM/yyyy 'alle' HH:mm")

/** "Oggi", "Ieri", "3 giorni fa", "Mai" per il riquadro del backup. */
export function formatBackupAge(iso: string | null, now: number = Date.now()) {
  if (!iso) return 'Mai'
  const then = new Date(iso)
  const a = new Date(now)
  const startOf = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()
  const days = Math.round((startOf(a) - startOf(then)) / 86_400_000)
  if (days <= 0) return 'Oggi'
  if (days === 1) return 'Ieri'
  return `${days} giorni fa`
}
