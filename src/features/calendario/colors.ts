import type { CalendarCategory, CalendarEvent, ID } from '@/db/types'

/** Colore degli eventi senza categoria ("Pavone" di Google Calendar). */
export const DEFAULT_EVENT_COLOR = '#039BE5'
/** Rosso della linea dell'ora attuale (come Google Calendar). */
export const NOW_LINE_COLOR = '#EA4335'

export function eventColor(
  e: Pick<CalendarEvent, 'categoryId'>,
  categories: Map<ID, CalendarCategory>,
) {
  return (e.categoryId && categories.get(e.categoryId)?.color) || DEFAULT_EVENT_COLOR
}
