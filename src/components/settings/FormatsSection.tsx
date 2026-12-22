import { SettingsSection } from '@/components/settings/SettingsSection'
import {
  ACCOUNT_VIEW_LABELS,
  DATE_FORMATS,
  NUMBER_LOCALES,
  TRANSACTION_VIEW_LABELS,
  dateSample,
  numberLocaleLabel,
} from '@/components/settings/settingLabels'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { usePreferences } from '@/hooks/usePreferences'

function PreferenceSelect<T extends string>({ id, label, value, options, name, onChange }: {
  id: string
  label: string
  value: T
  options: T[]
  name: (option: T) => string
  onChange: (value: T) => void
}) {
  return (
    <div className="min-w-0 space-y-2">
      <Label htmlFor={id}>{label}</Label>
      <Select value={value} onValueChange={(next) => next && onChange(next as T)}>
        <SelectTrigger id={id}>
          <SelectValue>{(current: string | null) => (current ? name(current as T) : '')}</SelectValue>
        </SelectTrigger>
        <SelectContent>
          {options.map((option) => <SelectItem key={option} value={option}>{name(option)}</SelectItem>)}
        </SelectContent>
      </Select>
    </div>
  )
}

export function FormatsSection() {
  const { prefs, set } = usePreferences()
  return (
    <SettingsSection id="formats">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <PreferenceSelect id="preferences-number-format" label="Numbers" value={prefs.numberLocale} options={NUMBER_LOCALES} name={numberLocaleLabel} onChange={(value) => set('numberLocale', value)} />
        <PreferenceSelect id="preferences-date-format" label="Dates" value={prefs.dateFormat} options={DATE_FORMATS} name={dateSample} onChange={(value) => set('dateFormat', value)} />
        <PreferenceSelect id="preferences-transaction-view" label="Transactions" value={prefs.txView} options={['flat', 'grouped']} name={(value) => TRANSACTION_VIEW_LABELS[value]} onChange={(value) => set('txView', value)} />
        <PreferenceSelect id="preferences-account-view" label="Accounts" value={prefs.accView} options={['flat', 'grouped']} name={(value) => ACCOUNT_VIEW_LABELS[value]} onChange={(value) => set('accView', value)} />
        <div className="space-y-2">
          <Label htmlFor="preferences-large-transaction-threshold">Alert me above</Label>
          <Input
            id="preferences-large-transaction-threshold"
            type="number"
            min={0}
            step={10}
            className="money"
            aria-describedby="preferences-large-transaction-note"
            value={prefs.largeTransactionThreshold}
            onChange={(event) => set('largeTransactionThreshold', Number(event.target.value) || 0)}
          />
          <p id="preferences-large-transaction-note" className="text-xs text-muted-foreground">
            {prefs.largeTransactionThreshold > 0 ? 'A larger expense shows on Home' : 'Off at 0'}
          </p>
        </div>
      </div>
    </SettingsSection>
  )
}
