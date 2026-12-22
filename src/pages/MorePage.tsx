import { NavLink, Navigate, useOutletContext } from 'react-router-dom'
import {
  ChevronRight,
  FileBarChart2,
  Lock,
  LogOut,
  Moon,
  Settings,
  Tag,
  type LucideIcon,
} from 'lucide-react'
import { useAuth } from '@/contexts/AuthContext'
import { useSignOut } from '@/hooks/useSignOut'
import { SignOutConfirm } from '@/components/layout/SignOutConfirm'
import { useTheme } from '@/contexts/ThemeContext'
import { useNetworkStatus } from '@/hooks/useNetworkStatus'
import { useMediaQuery } from '@/hooks/useMediaQuery'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Switch } from '@/components/ui/switch'
import { isLocked, type NavDestination } from '@/lib/navDestinations'
import type { AppLayoutContext } from '@/components/layout/AppLayout'

const DESTINATIONS: (NavDestination & { Icon: LucideIcon })[] = [
  { to: '/categories', label: 'Categories', icon: 'categories', Icon: Tag },
  { to: '/reports', label: 'Reports', icon: 'reports', Icon: FileBarChart2 },
  { to: '/settings', label: 'Settings', icon: 'settings', Icon: Settings },
]

const card = 'divide-y divide-border rounded-xl border border-border bg-card px-4'
const row =
  'flex min-h-14 w-full items-center gap-3 text-sm focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-inset focus-visible:ring-ring'

// Phones only: everything the bottom nav has no room for (M-02). Desktop
// reaches these from the top bar, so /more sends it home.
export default function MorePage() {
  const mobile = useMediaQuery('(max-width: 767px)')
  const { user, profile } = useAuth()
  const signOut = useSignOut()
  const { theme, toggleTheme } = useTheme()
  const { isOnline, pendingCount } = useNetworkStatus()
  const { setupComplete } = useOutletContext<AppLayoutContext>()
  if (!mobile) return <Navigate to="/" replace />
  const name = profile?.full_name ?? user?.email ?? 'Your account'
  const initials = name
    .split(' ')
    .map((part) => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase()
  const status = !isOnline
    ? 'Offline'
    : pendingCount > 0
      ? `${pendingCount} ${pendingCount === 1 ? 'change' : 'changes'} pending`
      : 'All changes synced'
  return (
    <div className="page-shell space-y-3 py-2">
      <div className="flex items-center gap-3 rounded-xl border border-border bg-card p-4">
        <Avatar className="size-11">
          <AvatarImage src={profile?.avatar_url ?? undefined} />
          <AvatarFallback className="bg-muted text-sm font-medium text-ink-2">{initials}</AvatarFallback>
        </Avatar>
        <div className="min-w-0">
          <p className="truncate text-sm font-medium">{name}</p>
          <p className="truncate text-meta text-muted-foreground">{status}</p>
        </div>
      </div>
      <nav aria-label="More destinations" className={card}>
        {DESTINATIONS.map((destination) => {
          const locked = isLocked(destination, setupComplete)
          const Icon = locked ? Lock : destination.Icon
          return (
            <NavLink
              key={destination.to}
              to={destination.to}
              title={locked ? `${destination.label} (finish setup to unlock)` : undefined}
              className={row}
            >
              <Icon className="size-5 shrink-0 text-ink-2" />
              <span className="min-w-0 flex-1 truncate">{destination.label}</span>
              <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
            </NavLink>
          )
        })}
      </nav>
      <div className={card}>
        <div className={row}>
          <Moon className="size-5 shrink-0 text-ink-2" />
          <span id="more-dark-theme" className="min-w-0 flex-1 truncate">Dark theme</span>
          <Switch aria-labelledby="more-dark-theme" checked={theme === 'dark'} onCheckedChange={toggleTheme} />
        </div>
        <button type="button" onClick={signOut.request} className={row}>
          <LogOut className="size-5 shrink-0 text-ink-2" />
          Sign out
        </button>
      </div>
      <SignOutConfirm {...signOut.confirm} />
    </div>
  )
}
