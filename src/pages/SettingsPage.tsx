import { useEffect, type ComponentType } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { AccountSection } from '@/components/settings/AccountSection'
import { AppearanceSection } from '@/components/settings/AppearanceSection'
import { BrowserStorageCard } from '@/components/settings/BrowserStorageCard'
import { BudgetsSection } from '@/components/settings/BudgetsSection'
import { ExchangeRatesCard } from '@/components/settings/ExchangeRatesCard'
import { FormatsSection } from '@/components/settings/FormatsSection'
import { LegalSection } from '@/components/settings/LegalSection'
import { MonthCycleSection } from '@/components/settings/MonthCycleSection'
import { NotificationsSection } from '@/components/settings/NotificationsSection'
import { ProfileSection } from '@/components/settings/ProfileSection'
import { QuickLogSettingsCard } from '@/components/settings/QuickLogSettingsCard'
import { SettingsIndex } from '@/components/settings/SettingsIndex'
import { useActiveSection } from '@/hooks/useActiveSection'
import { useMediaQuery } from '@/hooks/useMediaQuery'
import { SETTINGS_SECTIONS, settingsSection, type SettingsSectionId } from '@/lib/settingsSections'
import { cn } from '@/lib/utils'

const SECTIONS: Record<SettingsSectionId, ComponentType> = {
  profile: ProfileSection,
  appearance: AppearanceSection,
  formats: FormatsSection,
  'month-cycle': MonthCycleSection,
  budgets: BudgetsSection,
  'quick-log': QuickLogSettingsCard,
  notifications: NotificationsSection,
  'exchange-rates': ExchangeRatesCard,
  'browser-storage': BrowserStorageCard,
  legal: LegalSection,
  account: AccountSection,
}

const IDS = SETTINGS_SECTIONS.map((section) => section.id)

export default function SettingsPage() {
  const phone = useMediaQuery('(max-width: 767px)')
  const { hash, key } = useLocation()
  const open = settingsSection(hash)?.id
  const { active, pin } = useActiveSection(IDS)

  // A section's link: its own page on a phone, its place on this one from md. `key` makes a second
  // click on the same link count.
  useEffect(() => {
    if (phone) {
      document.getElementById('main')?.scrollTo(0, 0)
      return
    }
    if (!open) return
    const frame = requestAnimationFrame(() => {
      const section = document.getElementById(open)
      pin(open)
      section?.focus({ preventScroll: true })
      section?.scrollIntoView({ block: 'start' })
    })
    return () => cancelAnimationFrame(frame)
  }, [phone, open, key, pin])

  if (phone && !open) return <SettingsIndex />
  const shown = phone && open ? [open] : IDS

  return (
    <div className="page-shell flex items-start gap-6 py-2 md:pt-0 md:pb-8">
      <nav aria-label="Settings sections" className="sticky top-0 hidden w-60 shrink-0 lg:block">
        <ul className="space-y-0.5">
          {SETTINGS_SECTIONS.map((section) => (
            <li key={section.id}>
              <Link
                to={`#${section.id}`}
                aria-current={active === section.id ? 'true' : undefined}
                className={cn(
                  'flex h-9 items-center rounded-md px-3 text-sm transition-colors focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring',
                  active === section.id ? 'bg-accent font-medium text-accent-foreground' : 'text-ink-2 hover:bg-muted hover:text-foreground',
                )}
              >
                {section.label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
      <div className="min-w-0 flex-1 space-y-4">
        {shown.map((id) => {
          const Section = SECTIONS[id]
          return <Section key={id} />
        })}
      </div>
    </div>
  )
}
