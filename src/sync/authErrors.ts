/** Traduce gli errori di Supabase Auth in messaggi in italiano per l'utente. */
export function authErrorMessage(error: unknown): string {
  const e = (error ?? {}) as { code?: string; status?: number; message?: string; name?: string }
  const msg = (e.message ?? '').toLowerCase()

  // rete assente o server irraggiungibile
  if (
    e.name === 'AuthRetryableFetchError' ||
    e.status === 0 ||
    msg.includes('failed to fetch') ||
    msg.includes('network') ||
    msg.includes('load failed')
  )
    return 'Connessione non riuscita: controlla di essere online e riprova.'

  switch (e.code) {
    case 'invalid_credentials':
      return 'Email o password non corretti.'
    case 'email_not_confirmed':
      return 'Devi prima confermare l’email: apri il link che ti abbiamo mandato.'
    case 'user_already_exists':
    case 'email_exists':
      return 'Esiste già un account con questa email: accedi.'
    case 'weak_password':
      return 'Password troppo debole: usa almeno 8 caratteri, con lettere e numeri.'
    case 'email_address_invalid':
    case 'validation_failed':
      return 'Indirizzo email non valido.'
    case 'over_email_send_rate_limit':
    case 'over_request_rate_limit':
      return 'Troppi tentativi ravvicinati: aspetta qualche minuto e riprova.'
    case 'signup_disabled':
    case 'email_provider_disabled':
      return 'La creazione di nuovi account è disattivata nel database.'
    case 'same_password':
      return 'La nuova password deve essere diversa da quella attuale.'
    case 'session_not_found':
    case 'session_expired':
    case 'refresh_token_not_found':
      return 'Sessione scaduta: accedi di nuovo.'
  }

  if (msg.includes('invalid login credentials')) return 'Email o password non corretti.'
  if (msg.includes('email not confirmed'))
    return 'Devi prima confermare l’email: apri il link che ti abbiamo mandato.'
  if (msg.includes('already registered')) return 'Esiste già un account con questa email: accedi.'
  return 'Qualcosa è andato storto. Riprova tra poco.'
}

/** Controlli prima di contattare il server. `null` = tutto ok. */
export function validateCredentials(
  email: string,
  password: string,
  mode: 'signIn' | 'signUp',
): string | null {
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) return 'Scrivi un indirizzo email valido.'
  if (!password) return 'Scrivi la password.'
  if (mode === 'signUp') return validateNewPassword(password)
  return null
}

export const MIN_PASSWORD = 8

export function validateNewPassword(password: string): string | null {
  if (password.length < MIN_PASSWORD)
    return `La password deve avere almeno ${MIN_PASSWORD} caratteri.`
  return null
}
