import { DEFAULT_PREFERENCES, type Preferences } from './preferences.ts'

/**
 * The number and date formats chosen in Settings, as every formatter in src/lib reads them. They live here and
 * not in a React context, so a total, a chart tick or a sentence built in plain code follows the setting
 * without each component passing it down. AuthProvider sets them from the profile before the screens
 * under it render, and AppLayout redraws the open page when they change (`displayFormatKey`).
 *
 * Exports do not follow them: a file has to read the same whoever opens it.
 */
export type DisplayFormat = Pick<Preferences, 'numberLocale' | 'dateFormat'>

export const DEFAULT_DISPLAY_FORMAT: DisplayFormat = {
  numberLocale: DEFAULT_PREFERENCES.numberLocale,
  dateFormat: DEFAULT_PREFERENCES.dateFormat,
}

let current: DisplayFormat = DEFAULT_DISPLAY_FORMAT

export function displayFormat(): DisplayFormat {
  return current
}

export function setDisplayFormat({ numberLocale, dateFormat }: DisplayFormat): void {
  current = { numberLocale, dateFormat }
}

/** Changes whenever either format does. */
export function displayFormatKey({ numberLocale, dateFormat }: DisplayFormat): string {
  return `${numberLocale} ${dateFormat}`
}
