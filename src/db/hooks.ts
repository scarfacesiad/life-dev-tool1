import { useLiveQuery } from 'dexie-react-hooks'
import type { DependencyList } from 'react'

/**
 * Query reattiva su IndexedDB: il componente si aggiorna quando i dati cambiano.
 * Restituisce `fallback` finché la query non ha risposto.
 */
export function useLive<T>(query: () => Promise<T> | T, deps: DependencyList, fallback: T): T {
  return useLiveQuery(query, deps as unknown[], fallback) as T
}

/** Come useLive ma con `undefined` mentre carica (per distinguere "vuoto" da "in caricamento"). */
export function useLiveMaybe<T>(query: () => Promise<T> | T, deps: DependencyList): T | undefined {
  return useLiveQuery(query, deps as unknown[])
}
