import {
  CalendarDays,
  CircleUserRound,
  Dumbbell,
  Home,
  MessageCircleHeart,
  Moon,
  Settings,
  Target,
  Wallet,
  type LucideIcon,
} from 'lucide-react'
import type { SectionToken } from '@/theme/tokens'

export type SectionId =
  | 'home'
  | 'personale'
  | 'fitness'
  | 'money'
  | 'sonno'
  | 'obiettivi'
  | 'checkin'
  | 'calendario'
  | 'impostazioni'

export interface Section {
  id: SectionId
  label: string
  path: string
  icon: LucideIcon
  color?: SectionToken
  /** Voce nella barra in basso su telefono (le altre vanno in "Altro"). */
  mobilePrimary: boolean
}

export const SECTIONS: Section[] = [
  { id: 'home', label: 'Home', path: '/', icon: Home, mobilePrimary: true },
  { id: 'personale', label: 'Personale', path: '/personale', icon: CircleUserRound, color: 'personale', mobilePrimary: true },
  { id: 'money', label: 'Money', path: '/money', icon: Wallet, color: 'money', mobilePrimary: true },
  { id: 'obiettivi', label: 'Obiettivi', path: '/obiettivi', icon: Target, color: 'obiettivi', mobilePrimary: true },
  { id: 'calendario', label: 'Calendario', path: '/calendario', icon: CalendarDays, color: 'calendario', mobilePrimary: true },
  { id: 'fitness', label: 'Fitness', path: '/fitness', icon: Dumbbell, color: 'fitness', mobilePrimary: false },
  { id: 'sonno', label: 'Sonno', path: '/sonno', icon: Moon, color: 'sonno', mobilePrimary: false },
  { id: 'checkin', label: 'Check-in', path: '/checkin', icon: MessageCircleHeart, color: 'checkin', mobilePrimary: false },
  { id: 'impostazioni', label: 'Impostazioni', path: '/impostazioni', icon: Settings, mobilePrimary: false },
]

/** Ordine nella sidebar PC. */
export const SIDEBAR_ORDER: SectionId[] = [
  'home',
  'personale',
  'fitness',
  'money',
  'sonno',
  'obiettivi',
  'checkin',
  'calendario',
]

export const sectionById = (id: SectionId) => SECTIONS.find((s) => s.id === id)!
