import type { ReactNode } from 'react'
import { ChevronRight } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useAuth } from '@/contexts/AuthContext'
import { useExchangeRates } from '@/contexts/exchangeRatesState'
import { useTheme } from '@/contexts/ThemeContext'
import { SignOutConfirm } from '@/components/layout/SignOutConfirm'
import { DeleteAccountDialog } from '@/components/settings/DeleteAccountDialog'
import { FONT_SIZE_LABELS, THEME_LABELS, dateSample, numberSample } from '@/components/settings/settingLabels'
import { useCardReminderSetting } from '@/hooks/useCardReminderSetting'
import { useDeficitBehaviour } from '@/hooks/useDeficitBehaviour'
import { useMonthCycle } from '@/hooks/useMonthCycle'
import { useNetworkStatus } from '@/hooks/useNetworkStatus'
import { usePreferences } from '@/hooks/usePreferences'
import { useSignOut } from '@/hooks/useSignOut'
import { ordinal } from '@/lib/accountFormHints'
import { REFRESH_FREQUENCIES } from '@/lib/exchangeRates'
import { SETTINGS_SECTIONS, type SettingsSectionId } from '@/lib/settingsSections'

const GROUPS: SettingsSectionId[][] = [
  ['profile', 'appearance', 'formats'],
  ['month-cycle', 'budgets', 'quick-log', 'notifications', 'exchange-rates'],
  ['browser-storage', 'legal'],
]

const row = 'flex min-h-14 w-full items-center gap-3 py-2 text-left text-sm focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-inset focus-visible:ring-ring'

function Group({ children }: { children: ReactNode }) {
  return <ul className="divide-y divide-border rounded-xl border border-border bg-card px-4">{children}</ul>
}

/** Settings on a phone: what each section is set to now, and a page behind each row. */
export function SettingsIndex() {
  const { user, profile } = useAuth()
  const { themePreference, fontSize } = useTheme()
  const { prefs } = usePreferences()
  const { startDay } = useMonthCycle()
  const deficit = useDeficitBehaviour()
  const reminders = useCardReminderSetting()
  const { frequency } = useExchangeRates()
  const { pendingCount } = useNetworkStatus()
  const signOut = useSignOut()
  const quickLogDefaults = [prefs.quickLogAccountId, prefs.quickLogIncomeAccountId].filter(Boolean).length

  const now: Partial<Record<SettingsSectionId, string>> = {
    profile: `${profile?.full_name || user?.email || 'No name yet'}, ${profile?.default_currency ?? 'USD'}`,
    appearance: `${THEME_LABELS[themePreference]}, ${FONT_SIZE_LABELS[fontSize].toLowerCase()} text`,
    formats: `${numberSample(prefs.numberLocale)} and ${dateSample(prefs.dateFormat)}`,
    'month-cycle': `Starts on the ${ordinal(startDay)}`,
    budgets: deficit === 'carry' ? 'Overspending reduces the next cycle' : deficit === 'reset' ? 'Overspending starts fresh' : undefined,
    'quick-log': ['No default accounts', 'One default account', 'Default accounts chosen'][quickLogDefaults],
    notifications: reminders.on ? 'On' : 'Off',
    'exchange-rates': REFRESH_FREQUENCIES.find((option) => option.value === frequency)?.label,
    'browser-storage': pendingCount > 0 ? `Offline copy, ${pendingCount} waiting to sync` : 'Offline copy, nothing waiting to sync',
    legal: 'Privacy, terms and data deletion',
  }

  return (
    <div className="page-shell space-y-3 py-2">
      {GROUPS.map((ids) => (
        <Group key={ids[0]}>
          {ids.map((id) => (
            <li key={id}>
              <Link to={`#${id}`} className={row}>
                <span className="min-w-0 flex-1">
                  <span className="block">{SETTINGS_SECTIONS.find((section) => section.id === id)!.label}</span>
                  <span className="block truncate text-meta text-muted-foreground">{now[id]}</span>
                </span>
                <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />
              </Link>
            </li>
          ))}
        </Group>
      ))}
      <Group>
        <li><button type="button" className={row} onClick={signOut.request}>Sign out</button></li>
        <li><DeleteAccountDialog trigger={<button type="button" className={`${row} text-expense`}>Delete my account</button>} /></li>
      </Group>
      <SignOutConfirm {...signOut.confirm} />
    </div>
  )
}
