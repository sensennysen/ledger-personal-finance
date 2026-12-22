import { useEffect, useState } from 'react'
import { usePreferences } from '@/hooks/usePreferences'

type Permission = NotificationPermission | 'unsupported'

const supported = () => typeof window !== 'undefined' && 'Notification' in window

/** Card reminders: the account's setting, and whether this browser lets Ledger show them. */
export function useCardReminderSetting() {
  const { prefs, set } = usePreferences()
  const [permission, setPermission] = useState<Permission>(() => (supported() ? Notification.permission : 'unsupported'))

  useEffect(() => {
    if (!supported()) return
    const sync = () => setPermission(Notification.permission)
    window.addEventListener('focus', sync)
    document.addEventListener('visibilitychange', sync)
    return () => {
      window.removeEventListener('focus', sync)
      document.removeEventListener('visibilitychange', sync)
    }
  }, [])

  const setOn = async (on: boolean) => {
    if (!on || permission === 'granted') {
      set('creditCardNotificationsEnabled', on)
      return
    }
    if (permission === 'unsupported') return
    const result = await Notification.requestPermission()
    setPermission(result)
    set('creditCardNotificationsEnabled', result === 'granted')
  }

  return { permission, on: prefs.creditCardNotificationsEnabled && permission === 'granted', setOn }
}
