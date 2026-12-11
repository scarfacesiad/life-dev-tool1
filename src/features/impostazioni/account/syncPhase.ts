import {
  CloudAlert,
  CloudCheck,
  CloudOff,
  CloudSync,
  CloudUpload,
  type LucideIcon,
} from 'lucide-react'
import { useAuth } from '@/sync/auth'
import { useSyncStatus, type SyncPhase } from '@/sync/manager'
import type { Token } from '@/theme/tokens'

/** Come si presenta ogni stato della sync (scheda Account e indicatore nella navigazione). */
export const SYNC_PHASE: Record<
  SyncPhase,
  { label: string; token: Token; text: string; icon: LucideIcon }
> = {
  off: {
    label: 'Connesso',
    token: 'success',
    text: 'Avvio della sincronizzazione…',
    icon: CloudSync,
  },
  needsChoice: {
    label: 'Da scegliere',
    token: 'warning',
    text: 'Prima di sincronizzare scegli cosa fare dei dati di questo dispositivo.',
    icon: CloudAlert,
  },
  pending: {
    label: 'In attesa',
    token: 'warning',
    text: 'Ci sono modifiche da inviare: partono tra un attimo.',
    icon: CloudUpload,
  },
  syncing: {
    label: 'Sincronizzo…',
    token: 'accent',
    text: 'Sto allineando i dati…',
    icon: CloudSync,
  },
  synced: {
    label: 'Sincronizzato',
    token: 'success',
    text: 'I dati di questo dispositivo sono allineati con quelli online.',
    icon: CloudCheck,
  },
  offline: {
    label: 'Offline',
    token: 'text-muted',
    text: 'Sei offline: UrLife funziona lo stesso e le modifiche partono al ritorno della connessione.',
    icon: CloudOff,
  },
  error: { label: 'Errore', token: 'danger', text: '', icon: CloudAlert },
}

/** Stati che chiedono attenzione (pallino sull'indicatore / sul pulsante "Altro"). */
export const needsAttention = (phase: SyncPhase) => phase === 'needsChoice' || phase === 'error'

/** Pallino d'avviso sulla navigazione: solo per chi ha fatto l'accesso. */
export function useSyncAttention(): boolean {
  const signedIn = useAuth().status === 'signedIn'
  const { phase } = useSyncStatus()
  return signedIn && needsAttention(phase)
}
