import { AccountCombobox } from '@/components/transactions/AccountCombobox'
import { SettingsSection } from '@/components/settings/SettingsSection'
import { Button } from '@/components/ui/button'
import { InlineLoadError } from '@/components/ui/error-state'
import { Label } from '@/components/ui/label'
import { useAccounts } from '@/hooks/useAccounts'
import { usePreferences } from '@/hooks/usePreferences'
import { isQuickLogExpenseAccount, isQuickLogReceivingAccount } from '@/lib/quickLog'

const fields = [
  { key: 'quickLogAccountId', label: 'Default expense account', id: 'quick-log-expense-account', eligible: isQuickLogExpenseAccount },
  { key: 'quickLogIncomeAccountId', label: 'Default income account', id: 'quick-log-income-account', eligible: isQuickLogReceivingAccount },
] as const

export function QuickLogSettingsCard() {
  const { accounts, loading, error, refetch } = useAccounts()
  const { prefs, set } = usePreferences()
  return (
    <SettingsSection id="quick-log" note="Used when a phrase names no account">
      {error && <InlineLoadError message={error} onRetry={() => void refetch()} />}
      <div className="grid gap-4 sm:grid-cols-2">
        {fields.map(({ key, label, id, eligible }) => {
          const options = accounts.filter(eligible)
          return (
            <div key={key} className="min-w-0 space-y-2">
              <div className="flex h-5 items-center justify-between gap-2">
                <Label htmlFor={id}>{label}</Label>
                {prefs[key] && (
                  <Button type="button" variant="ghost" size="sm"
                    aria-label={'Clear ' + label.toLowerCase()} onClick={() => set(key, null)}>
                    Clear
                  </Button>
                )}
              </div>
              <AccountCombobox
                id={id}
                accounts={options}
                value={prefs[key]}
                onValueChange={(id) => set(key, id)}
                placeholder={loading ? 'Loading accounts…' : 'Select account'}
                disabled={loading || options.length === 0}
              />
              {!loading && !error && options.length === 0 && (
                <p className="text-xs text-muted-foreground">Add an account first</p>
              )}
            </div>
          )
        })}
      </div>
    </SettingsSection>
  )
}
