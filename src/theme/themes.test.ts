import { checkContrast, contrastRatio, formatRatio, normalizeHex } from './contrast'
import {
  activeTheme,
  applyThemeDef,
  deleteCustomTheme,
  exportThemeFile,
  importTheme,
  isModified,
  modifiedTokens,
  parseThemeFile,
  PRESET_THEMES,
  renameCustomTheme,
  resetColors,
  resetToken,
  saveAsTheme,
  setToken,
  themeFileName,
  themePalette,
  updateCustomTheme,
} from './themes'
import { DEFAULT_THEME_SETTINGS, resolvePalette, sanitizeThemeSettings } from './themeSettings'
import { ALL_TOKENS, DEFAULT_PALETTES } from './tokens'

const base = DEFAULT_THEME_SETTINGS

test('normalizeHex', () => {
  expect(normalizeHex('#abc')).toBe('#AABBCC')
  expect(normalizeHex(' e5603d ')).toBe('#E5603D')
  expect(normalizeHex('#12345')).toBeNull()
  expect(normalizeHex('rosso')).toBeNull()
})

test('contrasto WCAG', () => {
  expect(contrastRatio('#000000', '#FFFFFF')).toBeCloseTo(21, 5)
  expect(contrastRatio('#FFFFFF', '#FFFFFF')).toBeCloseTo(1, 5)
  // valore di riferimento: #767676 su bianco = 4,54
  expect(contrastRatio('#767676', '#FFFFFF')).toBeCloseTo(4.54, 2)
  expect(formatRatio(4.54)).toBe('4,5:1')
})

test('tutti i temi predefiniti hanno tutti i colori e contrasto sufficiente', () => {
  for (const t of PRESET_THEMES) {
    for (const mode of ['light', 'dark'] as const) {
      const p = themePalette(t, mode)
      for (const token of ALL_TOKENS)
        expect(normalizeHex(p[token]), `${t.id} ${mode} ${token}`).toBe(p[token])
      const low = checkContrast(p).filter((c) => !c.ok)
      expect(low.map((c) => `${t.id} ${mode} ${c.id} ${c.ratio.toFixed(2)}`)).toEqual([])
    }
  }
})

test('un contrasto basso viene segnalato', () => {
  const s = setToken(base, 'light', 'text', '#CCCCCC')
  const r = checkContrast(resolvePalette(s, 'light'))
  expect(r.find((c) => c.id === 'text-surface')!.ok).toBe(false)
})

test('applicare un tema, cambiare un colore, ripristinare', () => {
  const notte = PRESET_THEMES.find((t) => t.id === 'notte')!
  let s = applyThemeDef(base, notte)
  expect(s.themeId).toBe('notte')
  expect(isModified(s)).toBe(false)
  expect(resolvePalette(s, 'dark').accent).toBe('#8B8CF5')

  s = setToken(s, 'dark', 'accent', '#ff0000')
  expect(resolvePalette(s, 'dark').accent).toBe('#FF0000')
  expect(isModified(s)).toBe(true)
  expect([...modifiedTokens(s, 'dark')]).toEqual(['accent'])
  expect(modifiedTokens(s, 'light').size).toBe(0)

  s = resetToken(s, 'dark', 'accent')
  expect(isModified(s)).toBe(false)

  s = resetColors(s)
  expect(s.themeId).toBe('urlife')
  expect(resolvePalette(s, 'light')).toEqual(DEFAULT_PALETTES.light)
})

test('un colore uguale al default non viene salvato come differenza', () => {
  const s = setToken(base, 'light', 'accent', DEFAULT_PALETTES.light.accent.toLowerCase())
  expect(s.palettes.light).toEqual({})
  expect(setToken(base, 'light', 'accent', 'non valido')).toBe(base)
})

test('salvare, aggiornare, rinominare ed eliminare un tema personalizzato', () => {
  const changed = setToken(base, 'light', 'accent', '#123456')
  const { settings: s1, theme } = saveAsTheme(changed, '  Mio  ')
  expect(theme.name).toBe('Mio')
  expect(s1.themeId).toBe(theme.id)
  expect(isModified(s1)).toBe(false)

  // nome già usato (anche da un predefinito) → numerato
  expect(saveAsTheme(s1, 'mio').theme.name).toBe('mio (2)')
  expect(saveAsTheme(s1, 'Notte').theme.name).toBe('Notte (2)')

  const s2 = setToken(s1, 'light', 'bg', '#FAFAFA')
  expect(isModified(s2)).toBe(true)
  const s3 = updateCustomTheme(s2, theme.id)
  expect(isModified(s3)).toBe(false)
  expect(s3.customThemes[0].palettes.light.bg).toBe('#FAFAFA')

  const s4 = renameCustomTheme(s3, theme.id, 'Petrolio')
  expect(s4.customThemes[0].name).toBe('Petrolio (2)')

  const s5 = deleteCustomTheme(s4, theme.id)
  expect(s5.customThemes).toEqual([])
  expect(activeTheme(s5)).toBeNull()
  expect(isModified(s5)).toBe(true)
  // i colori in uso restano
  expect(resolvePalette(s5, 'light').bg).toBe('#FAFAFA')
})

test('esporta e reimporta un tema', () => {
  const { settings, theme } = saveAsTheme(setToken(base, 'dark', 'accent', '#00FF00'), 'Verde')
  const file = exportThemeFile(theme)
  expect(file.palettes.dark.accent).toBe('#00FF00')
  expect(file.palettes.light.bg).toBe(DEFAULT_PALETTES.light.bg)

  const parsed = parseThemeFile(JSON.stringify(file))
  expect(parsed.name).toBe('Verde')
  expect(parsed.palettes.dark).toEqual({ accent: '#00FF00' })

  const imported = importTheme(resetColors(settings), parsed)
  expect(imported.theme.name).toBe('Verde (2)')
  expect(imported.settings.themeId).toBe(imported.theme.id)
  expect(resolvePalette(imported.settings, 'dark').accent).toBe('#00FF00')
  expect(themeFileName('Notte Profonda è')).toBe('urlife-tema-notte-profonda-e.json')
})

test('import: file non validi e colori parziali', () => {
  expect(() => parseThemeFile('ciao')).toThrow('JSON')
  expect(() => parseThemeFile('{"kind":"altro"}')).toThrow('non è un tema')
  expect(() => parseThemeFile('{"kind":"urlife-theme","palettes":{}}')).toThrow('colori')
  expect(() =>
    parseThemeFile('{"kind":"urlife-theme","palettes":{"light":{"accent":"rosso"}}}'),
  ).toThrow('validi')
  const p = parseThemeFile(
    '{"kind":"urlife-theme","palettes":{"light":{"accent":"#abc","sconosciuto":"#000000","bg":12}}}',
  )
  expect(p.name).toBe('Tema importato')
  expect(p.palettes).toEqual({ light: { accent: '#AABBCC' }, dark: {} })
})

test('sanitizeThemeSettings accetta il vecchio formato', () => {
  const s = sanitizeThemeSettings({ mode: 'dark', palettes: { light: {}, dark: {} } } as never)
  expect(s).toEqual({
    mode: 'dark',
    palettes: { light: {}, dark: {} },
    themeId: 'urlife',
    customThemes: [],
  })
  expect(sanitizeThemeSettings({ mode: 'boh' } as never).mode).toBe('light')
})
