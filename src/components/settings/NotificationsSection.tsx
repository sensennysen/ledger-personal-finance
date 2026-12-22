import { SettingRow, SettingsSection } from '@/components/settings/SettingsSection'
import { Button } from '@/components/ui/button'
import { Switch } from '@/components/ui/switch'
import { useCardReminderSetting } from '@/hooks/useCardReminderSetting'

const REASON = {
  unsupported: 'This browser cannot show notifications',
  denied: 'Blocked in this browser. Allow notifications in its site settings first',
  default: 'Notifications are off in this browser',
  granted: '',
} as const

export function NotificationsSection() {
  const { permission, on, setOn } = useCardReminderSetting()
  return (
    <SettingsSection id="notifications">
      <ul>
        <SettingRow
          title="Credit card reminders"
          note={permission === 'granted' ? 'Statement and payment due dates' : `Statement and payment due dates. ${REASON[permission]}`}
        >
          {permission === 'default' ? (
            <Button variant="outline" onClick={() => void setOn(true)}>Turn on</Button>
          ) : (
            <Switch aria-label="Credit card reminders" checked={on} disabled={permission !== 'granted'} onCheckedChange={(checked) => void setOn(checked)} />
          )}
        </SettingRow>
      </ul>
    </SettingsSection>
  )
}
