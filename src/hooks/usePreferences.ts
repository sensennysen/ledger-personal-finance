import { useCallback } from 'react'
import { useAuth } from '@/contexts/AuthContext'
import { parsePreferences, type Preferences } from '@/lib/preferences'
import { trueMinus } from '@/lib/entryAmount'
import { formatEntryDate } from '@/lib/entryDate'

export type { DateFormat, NumberLocale, Preferences } from '@/lib/preferences'

/**
 * The signed-in user's preferences (LED-263), kept in `profiles.preferences` and read from the
 * profile, so every screen and device sees the same values. The cached profile is the local copy.
 */
export function usePreferences() {
  const { profile, setPreferences } = useAuth()
  const prefs = parsePreferences(profile?.preferences)

  const set = useCallback(<K extends keyof Preferences>(key: K, value: Preferences[K]) => {
    setPreferences({ [key]: value } as Partial<Preferences>)
  }, [setPreferences])

  const formatAmount = useCallback(
    (amount: number, currency: string) => {
      try {
        return trueMinus(new Intl.NumberFormat(prefs.numberLocale, {
          style: 'currency',
          currency,
          minimumFractionDigits: 2,
          maximumFractionDigits: 2,
        }).format(amount))
      } catch {
        return trueMinus(`${currency} ${amount.toFixed(2)}`)
      }
    },
    [prefs.numberLocale],
  )

  const formatDatePref = useCallback(
    (value: string) => (value ? formatEntryDate(value, { format: prefs.dateFormat }) : ''),
    [prefs.dateFormat],
  )

  return {
    prefs,
    set,
    formatAmount,
    formatDatePref,
  }
}
