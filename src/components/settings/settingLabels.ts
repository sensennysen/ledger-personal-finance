import type { FontSize } from '@/contexts/ThemeContext'
import type { DateFormat, NumberLocale, Preferences } from '@/lib/preferences'
import type { ThemePreference } from '@/lib/themePreference'
import { formatEntryDate } from '@/lib/entryDate'
import { getLocalDateString } from '@/lib/utils'

export const THEME_LABELS: Record<ThemePreference, string> = { light: 'Light', dark: 'Dark', system: 'System' }

export const FONT_SIZE_LABELS: Record<FontSize, string> = { sm: 'Small', md: 'Medium', lg: 'Large', xl: 'Extra large' }

const NUMBER_LOCALE_NAMES: Record<NumberLocale, string> = {
  'en-US': 'English (US)',
  'de-DE': 'German',
  'fr-FR': 'French',
  'ja-JP': 'Japanese',
  'zh-CN': 'Chinese',
}

export const NUMBER_LOCALES = Object.keys(NUMBER_LOCALE_NAMES) as NumberLocale[]
export const numberSample = (locale: NumberLocale) => new Intl.NumberFormat(locale).format(1234.56)
export const numberLocaleLabel = (locale: NumberLocale) => `${NUMBER_LOCALE_NAMES[locale]}, ${numberSample(locale)}`

export const DATE_FORMATS: DateFormat[] = ['MDY', 'DMY', 'YMD']
/** Today, in that format: a date says it plainer than MM/DD/YYYY. */
export const dateSample = (format: DateFormat) => formatEntryDate(getLocalDateString(), { format, withYear: true })

export const TRANSACTION_VIEW_LABELS: Record<Preferences['txView'], string> = {
  grouped: 'With daily totals',
  flat: 'Entries only',
}

export const ACCOUNT_VIEW_LABELS: Record<Preferences['accView'], string> = {
  flat: 'Assets and liabilities',
  grouped: 'Grouped by type',
}
