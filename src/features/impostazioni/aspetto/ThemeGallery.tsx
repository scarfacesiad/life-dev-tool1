import { useRef, useState } from 'react'
import { Check, Download, Pencil, RefreshCw, RotateCcw, Save, Trash2, Upload } from 'lucide-react'
import {
  Button,
  Card,
  CardHeader,
  ConfirmDialog,
  Menu,
  Sheet,
  TextField,
  useToast,
} from '@/components/ui'
import { cn } from '@/lib/cn'
import { downloadJson } from '@/lib/download'
import { useTheme } from '@/theme/ThemeProvider'
import {
  activeTheme,
  allThemes,
  applyThemeDef,
  deleteCustomTheme,
  exportThemeFile,
  importTheme,
  isModified,
  parseThemeFile,
  renameCustomTheme,
  resetColors,
  saveAsTheme,
  themeFileName,
  themePalette,
  updateCustomTheme,
  type ThemeDef,
} from '@/theme/themes'
import type { ThemeSettings } from '@/theme/themeSettings'
import type { ColorMode } from '@/theme/tokens'

type NameSheet = { kind: 'save' } | { kind: 'rename'; theme: ThemeDef } | null

/** Temi predefiniti e personalizzati + salva / esporta / importa / ripristina. */
export function ThemeGallery({ previewMode }: { previewMode: ColorMode }) {
  const { settings, setSettings } = useTheme()
  const toast = useToast()
  const fileRef = useRef<HTMLInputElement>(null)
  const [nameSheet, setNameSheet] = useState<NameSheet>(null)
  const [confirmReset, setConfirmReset] = useState(false)

  const themes = allThemes(settings)
  const active = activeTheme(settings)
  const modified = isModified(settings)

  /** Cambia le impostazioni con un toast "Annulla" che rimette quelle di prima. */
  const change = (next: ThemeSettings, message: string) => {
    const prev = settings
    setSettings(next)
    toast.show(message, {
      kind: 'success',
      action: { label: 'Annulla', onClick: () => setSettings(prev) },
    })
  }

  const exportCurrent = () => {
    const name = active ? (modified ? `${active.name} modificato` : active.name) : 'Il mio tema'
    downloadJson(themeFileName(name), exportThemeFile({ name, palettes: settings.palettes }))
  }

  const onImportFile = async (file: File | undefined) => {
    if (!file) return
    try {
      const parsed = parseThemeFile(await file.text())
      const { settings: next, theme } = importTheme(settings, parsed)
      change(next, `Tema «${theme.name}» importato e applicato`)
    } catch (e) {
      toast.show(e instanceof Error ? e.message : 'Impossibile importare il tema.', {
        kind: 'error',
      })
    } finally {
      if (fileRef.current) fileRef.current.value = ''
    }
  }

  return (
    <Card>
      <CardHeader
        title="Temi"
        subtitle={
          active
            ? `In uso: ${active.name}${modified ? ' (modificato)' : ''}`
            : 'In uso: colori personalizzati non salvati'
        }
      />
      <div
        className="grid grid-cols-2 gap-3 sm:grid-cols-3"
        role="list"
        aria-label="Temi disponibili"
      >
        {themes.map((t) => {
          const isActive = active?.id === t.id
          return (
            <div key={t.id} role="listitem" className="relative">
              <button
                type="button"
                onClick={() => {
                  if (isActive && !modified) return
                  change(applyThemeDef(settings, t), `Tema «${t.name}» applicato`)
                }}
                aria-pressed={isActive}
                aria-label={`Tema ${t.name}${isActive ? ', in uso' : ''}${isActive && modified ? ', modificato' : ''}`}
                className={cn(
                  'w-full rounded-[1.25rem] p-1.5 text-left transition active:scale-[0.98]',
                  isActive ? 'bg-surface-muted ring-2 ring-accent' : 'hover:bg-surface-muted',
                )}
              >
                <ThemeSwatch theme={t} mode={previewMode} />
                <span className="flex items-center gap-1.5 px-1.5 pt-2 pb-1 text-sm font-semibold">
                  <span className="min-w-0 flex-1 truncate">{t.name}</span>
                  {isActive && <Check className="size-4 shrink-0 text-accent" aria-hidden />}
                </span>
                <span className="block px-1.5 pb-1 text-xs text-muted">
                  {isActive && modified
                    ? 'Modificato'
                    : t.builtIn
                      ? 'Predefinito'
                      : 'Personalizzato'}
                </span>
              </button>
              {!t.builtIn && (
                <div className="absolute top-2.5 right-2.5">
                  <Menu
                    label={`Azioni del tema ${t.name}`}
                    triggerClassName="size-8 bg-surface/90 shadow-soft hover:bg-surface"
                    items={[
                      ...(isActive && modified
                        ? [
                            {
                              label: 'Aggiorna con i colori attuali',
                              icon: <RefreshCw className="size-4" />,
                              onSelect: () =>
                                change(
                                  updateCustomTheme(settings, t.id),
                                  `Tema «${t.name}» aggiornato`,
                                ),
                            },
                          ]
                        : []),
                      {
                        label: 'Rinomina',
                        icon: <Pencil className="size-4" />,
                        onSelect: () => setNameSheet({ kind: 'rename', theme: t }),
                      },
                      {
                        label: 'Esporta',
                        icon: <Download className="size-4" />,
                        onSelect: () => downloadJson(themeFileName(t.name), exportThemeFile(t)),
                      },
                      {
                        label: 'Elimina',
                        icon: <Trash2 className="size-4" />,
                        danger: true,
                        onSelect: () =>
                          change(deleteCustomTheme(settings, t.id), `Tema «${t.name}» eliminato`),
                      },
                    ]}
                  />
                </div>
              )}
            </div>
          )
        })}
      </div>

      <div className="mt-4 flex flex-wrap gap-2">
        <Button
          size="sm"
          icon={<Save className="size-4" />}
          onClick={() => setNameSheet({ kind: 'save' })}
        >
          Salva come tema
        </Button>
        <Button
          size="sm"
          variant="secondary"
          icon={<Download className="size-4" />}
          onClick={exportCurrent}
        >
          Esporta
        </Button>
        <Button
          size="sm"
          variant="secondary"
          icon={<Upload className="size-4" />}
          onClick={() => fileRef.current?.click()}
        >
          Importa
        </Button>
        <Button
          size="sm"
          variant="ghost"
          icon={<RotateCcw className="size-4" />}
          onClick={() => setConfirmReset(true)}
          disabled={active?.id === 'urlife' && !modified}
        >
          Ripristina default
        </Button>
        <input
          ref={fileRef}
          type="file"
          accept="application/json,.json"
          className="hidden"
          aria-label="File del tema da importare"
          onChange={(e) => onImportFile(e.target.files?.[0])}
        />
      </div>

      <ThemeNameSheet
        sheet={nameSheet}
        onClose={() => setNameSheet(null)}
        onSubmit={(name) => {
          if (nameSheet?.kind === 'rename') {
            setSettings(renameCustomTheme(settings, nameSheet.theme.id, name))
          } else {
            const { settings: next, theme } = saveAsTheme(settings, name)
            setSettings(next)
            toast.show(`Tema «${theme.name}» salvato`, { kind: 'success' })
          }
          setNameSheet(null)
        }}
      />

      <ConfirmDialog
        open={confirmReset}
        title="Ripristinare i colori di default?"
        message="Tornano i colori del tema UrLife, in chiaro e in scuro. I temi salvati restano."
        confirmLabel="Ripristina"
        onCancel={() => setConfirmReset(false)}
        onConfirm={() => {
          setConfirmReset(false)
          change(resetColors(settings), 'Colori di default ripristinati')
        }}
      />
    </Card>
  )
}

/** Miniatura del tema: sfondo, card, sidebar e colore principale. */
function ThemeSwatch({ theme, mode }: { theme: ThemeDef; mode: ColorMode }) {
  const p = themePalette(theme, mode)
  return (
    <span
      className="flex h-16 gap-1.5 overflow-hidden rounded-2xl p-1.5"
      style={{ background: p.bg }}
      aria-hidden
    >
      <span className="w-4 rounded-lg" style={{ background: p['surface-strong'] }} />
      <span
        className="flex flex-1 flex-col gap-1 rounded-lg p-1.5"
        style={{ background: p.surface }}
      >
        <span className="h-1.5 w-3/4 rounded-full" style={{ background: p.text }} />
        <span className="h-1.5 w-1/2 rounded-full" style={{ background: p['text-muted'] }} />
        <span className="mt-auto flex items-center gap-1">
          <span className="h-2 flex-1 rounded-full" style={{ background: p.accent }} />
          <span className="size-2 rounded-full" style={{ background: p.money }} />
          <span className="size-2 rounded-full" style={{ background: p.sonno }} />
        </span>
      </span>
    </span>
  )
}

function ThemeNameSheet({
  sheet,
  onClose,
  onSubmit,
}: {
  sheet: NameSheet
  onClose: () => void
  onSubmit: (name: string) => void
}) {
  return (
    <Sheet
      open={sheet != null}
      onClose={onClose}
      title={sheet?.kind === 'rename' ? 'Rinomina tema' : 'Salva come tema'}
      size="sm"
    >
      {sheet && (
        <NameForm
          initial={sheet.kind === 'rename' ? sheet.theme.name : ''}
          submitLabel={sheet.kind === 'rename' ? 'Rinomina' : 'Salva'}
          hint={sheet.kind === 'save' ? 'Salva i colori attuali, in chiaro e in scuro.' : undefined}
          onSubmit={onSubmit}
        />
      )}
    </Sheet>
  )
}

function NameForm({
  initial,
  submitLabel,
  hint,
  onSubmit,
}: {
  initial: string
  submitLabel: string
  hint?: string
  onSubmit: (name: string) => void
}) {
  const [name, setName] = useState(initial)
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        if (name.trim()) onSubmit(name.trim())
      }}
    >
      <TextField
        label="Nome del tema"
        value={name}
        maxLength={40}
        hint={hint}
        placeholder="Es. Il mio tramonto"
        onChange={(e) => setName(e.target.value)}
      />
      <Button type="submit" block className="mt-5" disabled={!name.trim()}>
        {submitLabel}
      </Button>
    </form>
  )
}
