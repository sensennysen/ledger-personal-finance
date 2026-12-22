import { parseCustomRange } from './reportCycle.ts'
import { settingsSection } from './settingsSections.ts'

export const PAGE_ACTIONS_ID = 'page-actions'
/** Where a page that owns its heading (an account) puts it: the desktop header row and the phone bar. */
export const PAGE_TITLE_ID = 'page-title'
export const MOBILE_TITLE_ID = 'mobile-page-title'
/** One quiet line under the heading in the desktop header row. */
export const PAGE_NOTE_ID = 'page-note'
/** A switch between a page's views, beside its heading. */
export const PAGE_SWITCH_ID = 'page-switch'
/** The page's own icon buttons in the phone bar. */
export const MOBILE_TOOLS_ID = 'mobile-page-tools'

export interface HeaderMeta {
  title: string
  showStepper: boolean
  // false when the page owns the visible heading (e.g. the account name)
  titleIsHeading: boolean
  /** The page one level up, for a page inside a section. `phoneOnly`: from md the tabs reach it directly. */
  back?: { to: string; label: string; phoneOnly?: boolean }
}

const STEPPER_PATHS = ['/', '/transactions', '/budgets', '/reports']

const TITLES: Record<string, string> = {
  '/': 'Home',
  '/accounts': 'Accounts',
  '/transactions': 'Activity',
  '/categories': 'Categories',
  '/budgets': 'Budgets',
  '/reports': 'Reports',
  '/thirteenth-month': 'Reports',
  '/settings': 'Settings',
  '/more': 'More',
}

// Goals, custom report ranges and Activity's review and repeating lists are independent of the selected cycle.
function followsCycle(pathname: string, search: string): boolean {
  if (!STEPPER_PATHS.includes(pathname)) return false
  if (pathname === '/reports' && parseCustomRange(search)) return false
  const params = new URLSearchParams(search)
  if (pathname === '/transactions' && (params.get('review') === 'needed' || params.get('recurring') === '1')) return false
  return !(pathname === '/budgets' && params.get('view') === 'goals')
}

const MORE = { to: '/more', label: 'More', phoneOnly: true }
/** On a phone these open from More, so they lead back to it. */
const UNDER_MORE = ['/categories', '/reports', '/thirteenth-month', '/settings']

/** What the shell knows beyond the address: Home is the setup steps until the first entry. */
interface HeaderState {
  hash?: string
  settingUp?: boolean
}

export function resolveHeaderMeta(pathname: string, search = '', { settingUp = false }: HeaderState = {}): HeaderMeta {
  if (pathname === '/' && settingUp) return { title: 'Set up Ledger', showStepper: false, titleIsHeading: true }
  if (/^\/accounts\/[^/]+$/.test(pathname)) {
    return { title: 'Account', showStepper: false, titleIsHeading: false, back: { to: '/accounts', label: 'Accounts' } }
  }
  return {
    title: TITLES[pathname] ?? 'Page not found',
    showStepper: followsCycle(pathname, search),
    titleIsHeading: true,
    ...(UNDER_MORE.includes(pathname) && { back: MORE }),
  }
}

/** The phone bar: a section of Settings is a page of its own there, one level under Settings. */
export function resolvePhoneMeta(pathname: string, search = '', state: HeaderState = {}): HeaderMeta {
  const meta = resolveHeaderMeta(pathname, search, state)
  const section = pathname === '/settings' ? settingsSection(state.hash ?? '') : null
  return section ? { ...meta, title: section.label, back: { to: '/settings', label: 'Settings', phoneOnly: true } } : meta
}
