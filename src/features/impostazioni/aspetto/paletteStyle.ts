import { cssVarName, type Palette, type Token } from '@/theme/tokens'

/** Variabili CSS `--ul-*` da mettere nello `style` di un elemento (anteprime dei temi). */
export function paletteStyle(palette: Palette): React.CSSProperties {
  const style: Record<string, string> = {}
  for (const [token, value] of Object.entries(palette)) style[cssVarName(token as Token)] = value
  return style as React.CSSProperties
}
