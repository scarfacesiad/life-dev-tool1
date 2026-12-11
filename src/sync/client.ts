import type { SupabaseClient } from '@supabase/supabase-js'
import { isSyncConfigured, SUPABASE_KEY, SUPABASE_URL } from './config'

let clientPromise: Promise<SupabaseClient> | null = null

/**
 * Client Supabase, scaricato solo se la sync è configurata (chi usa l'app solo in locale non
 * paga il peso della libreria). `null` se non configurato.
 */
export function getSupabase(): Promise<SupabaseClient> | null {
  if (!isSyncConfigured) return null
  clientPromise ??= import('@supabase/supabase-js').then(({ createClient }) =>
    createClient(SUPABASE_URL, SUPABASE_KEY, {
      auth: {
        storageKey: 'urlife.auth',
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
        // "implicit": il link di conferma/recupero funziona anche se si apre in un altro browser
        // (su iPhone i link delle email si aprono in Safari, non nella PWA installata)
        flowType: 'implicit',
      },
    }),
  )
  return clientPromise
}
