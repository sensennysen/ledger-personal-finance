import { argbFromHex, hexFromArgb, themeFromSourceColor } from '@material/material-color-utilities'
import { accentTokens } from './accentTheme.ts'
import type { Theme } from './themePreference.ts'

/** A custom accent's colors in one theme: the tones Material picks for it, with the text on them checked for contrast (LED-151). */
export function accentColors(accent: string, theme: Theme) {
  const scheme = themeFromSourceColor(argbFromHex(accent)).schemes[theme]
  return accentTokens({
    primary: hexFromArgb(scheme.primary),
    onPrimary: hexFromArgb(scheme.onPrimary),
    container: hexFromArgb(scheme.primaryContainer),
    onContainer: hexFromArgb(scheme.onPrimaryContainer),
  })
}
