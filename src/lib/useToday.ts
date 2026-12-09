import { useEffect, useState } from 'react'
import { todayKey } from './dates'

/** Giorno logico corrente; si aggiorna da solo quando la giornata cambia (alle 04:00). */
export function useToday() {
  const [today, setToday] = useState(todayKey)
  useEffect(() => {
    const tick = () => setToday((prev) => (prev === todayKey() ? prev : todayKey()))
    const id = window.setInterval(tick, 30_000)
    document.addEventListener('visibilitychange', tick)
    return () => {
      window.clearInterval(id)
      document.removeEventListener('visibilitychange', tick)
    }
  }, [])
  return today
}
