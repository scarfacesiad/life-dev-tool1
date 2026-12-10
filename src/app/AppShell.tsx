import { useState } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router-dom'
import { LayoutGrid, Plus } from 'lucide-react'
import { Button, IconButton, Sheet } from '@/components/ui'
import { cn } from '@/lib/cn'
import { tokenVar } from '@/theme/tokens'
import { SECTIONS, SIDEBAR_ORDER, sectionById, type Section } from './sections'
import { ThemeToggle } from './ThemeToggle'
import { SyncIndicator, SyncPrompts } from './SyncStatus'
import { useSyncAttention } from '@/features/impostazioni/account/syncPhase'
import { useQuickAdd } from './QuickAdd'
import { useExceededCaps } from '@/features/obiettivi/api'
import type { SectionId } from './sections'

/** Sezioni con un avviso (pallino rosso): il tetto di spesa superato vale per Money e Obiettivi. */
function useSectionAlerts(): Set<SectionId> {
  const over = useExceededCaps().length > 0
  return new Set<SectionId>(over ? ['money', 'obiettivi'] : [])
}

function AlertDot({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        'absolute size-2.5 rounded-full bg-danger ring-2 ring-surface-strong',
        className,
      )}
      aria-hidden
    />
  )
}

function isActive(section: Section, pathname: string) {
  return section.path === '/' ? pathname === '/' : pathname.startsWith(section.path)
}

function SidebarLink({ section, alert }: { section: Section; alert?: boolean }) {
  const Icon = section.icon
  return (
    <NavLink
      to={section.path}
      end={section.path === '/'}
      aria-label={alert ? `${section.label} (avviso)` : undefined}
      className={({ isActive: active }) =>
        cn(
          'group flex min-h-12 items-center gap-3.5 rounded-full py-1.5 pr-4 pl-1.5 text-sm transition',
          active ? 'bg-white/10 font-semibold text-on-strong' : 'text-on-strong/60 hover:text-on-strong',
        )
      }
    >
      {({ isActive: active }) => (
        <>
          <span
            className={cn(
              'relative flex size-10 items-center justify-center rounded-full transition',
              active ? 'bg-white shadow-soft' : 'bg-white/90 group-hover:bg-white',
            )}
          >
            <Icon
              className="size-[18px]"
              style={{ color: active ? tokenVar(section.color ?? 'accent') : '#2C2C2C' }}
              aria-hidden
            />
            {alert && <AlertDot className="-top-0.5 -right-0.5" />}
          </span>
          {section.label}
        </>
      )}
    </NavLink>
  )
}

function Sidebar() {
  const alerts = useSectionAlerts()
  return (
    <aside className="fixed inset-y-4 left-4 z-30 hidden w-60 flex-col rounded-[2rem] bg-gradient-to-b from-surface-strong to-surface-strong/90 p-4 text-on-strong shadow-soft md:flex">
      <div className="mb-6 flex items-center gap-2.5 px-2 pt-2">
        <span className="flex size-9 items-center justify-center rounded-full bg-accent shadow-glow">
          <span className="size-3 rounded-full bg-on-accent" />
        </span>
        <span className="text-xl font-bold tracking-tight">UrLife</span>
      </div>
      <nav aria-label="Sezioni" className="flex flex-1 flex-col gap-1 overflow-y-auto">
        {SIDEBAR_ORDER.map((id) => (
          <SidebarLink key={id} section={sectionById(id)} alert={alerts.has(id)} />
        ))}
      </nav>
      <div className="mt-4 space-y-3 border-t border-white/10 pt-4">
        <SidebarLink section={sectionById('impostazioni')} />
        <SyncIndicator onDark />
        <ThemeToggle onDark compact />
      </div>
    </aside>
  )
}

function MobileNav() {
  const { pathname } = useLocation()
  const [moreOpen, setMoreOpen] = useState(false)
  const primary = SECTIONS.filter((s) => s.mobilePrimary)
  const secondary = SECTIONS.filter((s) => !s.mobilePrimary)
  const moreActive = secondary.some((s) => isActive(s, pathname))
  const alerts = useSectionAlerts()
  const syncAttention = useSyncAttention()

  return (
    <>
      <nav
        aria-label="Sezioni"
        className="fixed inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-30 flex items-center justify-between rounded-full bg-surface-strong p-1.5 text-on-strong shadow-soft md:hidden"
      >
        {primary.map((s) => {
          const Icon = s.icon
          const active = isActive(s, pathname)
          return (
            <NavLink
              key={s.id}
              to={s.path}
              end={s.path === '/'}
              aria-label={alerts.has(s.id) ? `${s.label} (avviso)` : s.label}
              className={cn(
                'relative flex h-12 items-center justify-center gap-1.5 rounded-full transition-all',
                active ? 'bg-on-strong px-3.5 text-surface-strong shadow-soft' : 'w-11 text-on-strong/70',
              )}
            >
              <Icon
                className="size-5 shrink-0"
                style={active ? { color: tokenVar(s.color ?? 'accent') } : undefined}
                aria-hidden
              />
              {active && <span className="text-xs font-semibold">{s.label}</span>}
              {alerts.has(s.id) && <AlertDot className="top-2 right-1.5" />}
            </NavLink>
          )
        })}
        <button
          type="button"
          aria-label={syncAttention ? 'Altro (avviso)' : 'Altro'}
          onClick={() => setMoreOpen(true)}
          className={cn(
            'relative flex h-12 items-center justify-center gap-1.5 rounded-full transition-all',
            moreActive ? 'bg-on-strong px-3.5 text-surface-strong shadow-soft' : 'w-11 text-on-strong/70',
          )}
        >
          <LayoutGrid className="size-5" aria-hidden />
          {moreActive && <span className="text-xs font-semibold">Altro</span>}
          {syncAttention && <AlertDot className="top-2 right-1.5" />}
        </button>
      </nav>

      <Sheet open={moreOpen} onClose={() => setMoreOpen(false)} title="Altro" placement="bottom">
        <div className="grid grid-cols-2 gap-3">
          {secondary.map((s) => {
            const Icon = s.icon
            return (
              <NavLink
                key={s.id}
                to={s.path}
                onClick={() => setMoreOpen(false)}
                className="flex min-h-16 items-center gap-3 rounded-3xl bg-surface p-3 font-medium shadow-soft"
              >
                <span className="flex size-10 items-center justify-center rounded-full bg-surface-muted">
                  <Icon className="size-5" style={{ color: tokenVar(s.color ?? 'text') }} aria-hidden />
                </span>
                {s.label}
              </NavLink>
            )
          })}
        </div>
        <SyncIndicator className="mt-5" onNavigate={() => setMoreOpen(false)} />
        <div className="mt-5">
          <p className="mb-2 text-sm font-medium text-muted">Aspetto</p>
          <ThemeToggle />
        </div>
      </Sheet>
    </>
  )
}

export function AppShell() {
  const quickAdd = useQuickAdd()
  return (
    <div className="min-h-dvh">
      <Sidebar />
      <div className="md:pl-68">
        {/* "+" su PC: in alto a destra */}
        <div className="pointer-events-none sticky top-0 z-20 hidden justify-end px-8 pt-6 md:flex">
          <Button className="pointer-events-auto" icon={<Plus className="size-5" />} onClick={() => quickAdd.open()}>
            Aggiungi
          </Button>
        </div>
        <main className="mx-auto w-full max-w-7xl px-4 pt-4 pb-32 md:-mt-14 md:px-8 md:pb-10">
          <Outlet />
        </main>
      </div>
      <MobileNav />
      <SyncPrompts />
      {/* "+" flottante su telefono */}
      <IconButton
        label="Aggiungi"
        variant="primary"
        size="lg"
        className="fixed right-4 bottom-[calc(max(0.75rem,env(safe-area-inset-bottom))+4.5rem)] z-30 md:hidden"
        onClick={() => quickAdd.open()}
      >
        <Plus className="size-7" />
      </IconButton>
    </div>
  )
}
