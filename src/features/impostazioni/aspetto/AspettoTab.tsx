import { useMemo, useState } from 'react'
import { Card, CardHeader } from '@/components/ui'
import { ThemeToggle } from '@/app/ThemeToggle'
import { checkContrast } from '@/theme/contrast'
import { useTheme } from '@/theme/ThemeProvider'
import { modifiedTokens, resetToken, setToken } from '@/theme/themes'
import { resolvePalette } from '@/theme/themeSettings'
import type { ColorMode } from '@/theme/tokens'
import { CategoryColors } from './CategoryColors'
import { ColorEditor } from './ColorEditor'
import { ContrastCard } from './ContrastCard'
import { ThemeGallery } from './ThemeGallery'
import { ThemePreview } from './ThemePreview'

/**
 * Impostazioni → Aspetto. Su PC l'anteprima e la leggibilità restano a destra
 * (sticky) mentre si scorrono i colori; su telefono stanno subito dopo i temi.
 */
export function AspettoTab() {
  const { settings, mode, update } = useTheme()
  // si modifica la palette della modalità in uso, finché non si sceglie l'altra
  const [chosenMode, setChosenMode] = useState<ColorMode | null>(null)
  const editMode = chosenMode ?? mode

  const palette = useMemo(() => resolvePalette(settings, editMode), [settings, editMode])
  const contrast = useMemo(() => checkContrast(palette), [palette])
  const modified = useMemo(() => modifiedTokens(settings, editMode), [settings, editMode])

  return (
    <div className="grid grid-cols-1 gap-4 md:gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(320px,400px)] lg:items-start">
      <Card className="lg:col-start-1">
        <CardHeader
          title="Modalità"
          subtitle="Automatica segue il sistema. Il toggle rapido è anche nella sidebar e nel menu Altro."
        />
        <ThemeToggle />
      </Card>

      <div className="lg:col-start-1">
        <ThemeGallery previewMode={editMode} />
      </div>

      <aside className="flex flex-col gap-4 md:gap-5 lg:sticky lg:top-6 lg:col-start-2 lg:row-span-4 lg:row-start-1">
        <Card>
          <CardHeader
            title="Anteprima"
            subtitle={`Palette ${editMode === 'dark' ? 'scura' : 'chiara'}${editMode === mode ? ', in uso ora' : ''}`}
          />
          <ThemePreview palette={palette} mode={editMode} />
        </Card>
        <ContrastCard results={contrast} palette={palette} mode={editMode} />
      </aside>

      <div className="lg:col-start-1">
        <ColorEditor
          editMode={editMode}
          onEditMode={setChosenMode}
          palette={palette}
          modified={modified}
          contrast={contrast}
          onChange={(token, value) => update((s) => setToken(s, editMode, token, value))}
          onReset={(token) => update((s) => resetToken(s, editMode, token))}
        />
      </div>

      <div className="lg:col-start-1">
        <CategoryColors />
      </div>
    </div>
  )
}
