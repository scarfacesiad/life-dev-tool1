import {
  Cigarette,
  ListTodo,
  Moon,
  Scale,
  TrendingUp,
  Utensils,
  Wallet,
  type LucideIcon,
} from 'lucide-react'
import type { QuickAddKind } from '@/features/home/QuickForms'

/** Voci del "+" (decisione 11), nello stesso ordine in Home e nel foglio. */
export const QUICK_ITEMS: Array<{ kind: QuickAddKind; label: string; icon: LucideIcon }> = [
  { kind: 'spesa', label: 'Spesa', icon: Wallet },
  { kind: 'entrata', label: 'Entrata', icon: TrendingUp },
  { kind: 'dipendenza', label: 'Dipendenza', icon: Cigarette },
  { kind: 'todo', label: 'To-do', icon: ListTodo },
  { kind: 'sonno', label: 'Sonno', icon: Moon },
  { kind: 'pasto', label: 'Pasto', icon: Utensils },
  { kind: 'peso', label: 'Peso', icon: Scale },
]
