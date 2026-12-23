import { useCallback } from 'react'
import { useAuth } from '@/contexts/AuthContext'
import { parsePreferences, type Preferences } from '@/lib/preferences'

export type { DateFormat, NumberLocale, Preferences } from '@/lib/preferences'

/**
 * The signed-in user's preferences (LED-263), kept in `profiles.preferences` and read from the
 * profile, so every screen and device sees the same values. The cached profile is the local copy.
 * The number and date formats are applied by the formatters themselves (src/lib/displayFormat.ts).
 */
export function usePreferences() {
  const { profile, setPreferences } = useAuth()
  const prefs = parsePreferences(profile?.preferences)

  const set = useCallback(<K extends keyof Preferences>(key: K, value: Preferences[K]) => {
    setPreferences({ [key]: value } as Partial<Preferences>)
  }, [setPreferences])

  return { prefs, set }
}
