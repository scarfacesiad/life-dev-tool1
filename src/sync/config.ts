/**
 * Configurazione del database online (Supabase).
 *
 * Le chiavi sono pubbliche (la sicurezza la fanno le regole RLS del database, vedi
 * `supabase/schema.sql`). Si leggono sia i nomi `VITE_…` (file `.env.local`) sia i
 * `NEXT_PUBLIC_SUPABASE_…` che Vercel crea da solo collegando Supabase dal Marketplace
 * (`envPrefix` in vite.config.ts). Senza chiavi l'app funziona solo in locale.
 */
const env = import.meta.env as Record<string, string | undefined>

const first = (...values: (string | undefined)[]) => values.find((v) => v?.trim())?.trim() ?? ''

export const SUPABASE_URL = first(env.VITE_SUPABASE_URL, env.NEXT_PUBLIC_SUPABASE_URL)

export const SUPABASE_KEY = first(
  env.VITE_SUPABASE_ANON_KEY,
  env.VITE_SUPABASE_PUBLISHABLE_KEY,
  env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
  env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
)

export const isSyncConfigured = !!SUPABASE_URL && !!SUPABASE_KEY
