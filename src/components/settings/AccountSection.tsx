import { SettingRow, SettingsSection } from '@/components/settings/SettingsSection'
import { DeleteAccountDialog } from '@/components/settings/DeleteAccountDialog'
import { SignOutConfirm } from '@/components/layout/SignOutConfirm'
import { Button } from '@/components/ui/button'
import { useSignOut } from '@/hooks/useSignOut'

export function AccountSection() {
  const signOut = useSignOut()
  return (
    <SettingsSection id="account">
      <ul>
        <SettingRow title="Sign out" note="On this device only">
          <Button variant="outline" onClick={signOut.request}>Sign out</Button>
        </SettingRow>
        <SettingRow title="Delete account" note="Removes your account and all its data. This cannot be undone">
          <DeleteAccountDialog trigger={<Button variant="outline" className="border-expense text-expense hover:bg-expense-container">Delete my account</Button>} />
        </SettingRow>
      </ul>
      <SignOutConfirm {...signOut.confirm} />
    </SettingsSection>
  )
}
