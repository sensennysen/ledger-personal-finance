// The sections of Settings, in order. Each is an anchor on desktop and a page of its own on phones, both
// at /settings#<id>, so one link works on either.

export const SETTINGS_SECTIONS = [
  { id: 'profile', label: 'Profile' },
  { id: 'appearance', label: 'Appearance' },
  { id: 'formats', label: 'Formats and views' },
  { id: 'month-cycle', label: 'Month cycle' },
  { id: 'budgets', label: 'Budgets' },
  { id: 'quick-log', label: 'Quick Log' },
  { id: 'notifications', label: 'Notifications' },
  { id: 'exchange-rates', label: 'Exchange rates' },
  // The Cookies and storage notice links to this id.
  { id: 'browser-storage', label: 'This device' },
  { id: 'legal', label: 'Legal' },
  { id: 'account', label: 'Account' },
] as const

export type SettingsSectionId = (typeof SETTINGS_SECTIONS)[number]['id']

export function settingsSection(hash: string): (typeof SETTINGS_SECTIONS)[number] | null {
  return SETTINGS_SECTIONS.find((section) => `#${section.id}` === hash) ?? null
}
