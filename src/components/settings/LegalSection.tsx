import { Link } from 'react-router-dom'
import { SettingsSection } from '@/components/settings/SettingsSection'

const LINKS = [
  { to: '/privacy', label: 'Privacy' },
  { to: '/terms', label: 'Terms' },
  { to: '/cookies', label: 'Cookies and storage' },
  { to: '/notices', label: 'Notices' },
  { to: '/data-deletion', label: 'Data deletion' },
]

export function LegalSection() {
  return (
    <SettingsSection id="legal">
      <ul className="flex flex-wrap gap-x-5 max-md:flex-col">
        {LINKS.map((link) => (
          <li key={link.to}>
            <Link to={link.to} className="inline-flex items-center rounded-xs text-meta font-medium text-primary hover:underline max-md:h-11">{link.label}</Link>
          </li>
        ))}
      </ul>
    </SettingsSection>
  )
}
