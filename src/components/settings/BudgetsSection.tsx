import { useState } from 'react'
import { useAuth } from '@/contexts/AuthContext'
import { SettingsSection } from '@/components/settings/SettingsSection'
import { FormError } from '@/components/ui/form-error'
import { useDeficitBehaviour } from '@/hooks/useDeficitBehaviour'
import { deficitOutcome, type DeficitBehaviour } from '@/lib/budgetRollover'
import { describeDataError, type FormErrorValue } from '@/lib/dataErrors'
import { supabase } from '@/lib/supabase'
import { cn, formatCurrency } from '@/lib/utils'

const BUDGET = 600
const SPENT = 742.3

export function BudgetsSection() {
  const { user, profile, refreshProfile } = useAuth()
  const current = useDeficitBehaviour()
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<FormErrorValue>(null)
  const money = (amount: number) => formatCurrency(amount, profile?.default_currency ?? 'USD')
  const example = `${money(SPENT)} spent of ${money(BUDGET)}. The next cycle opens at `
  const options: { value: DeficitBehaviour; label: string; detail: string }[] = [
    { value: 'reset', label: 'Start the next cycle fresh', detail: `${example}${money(deficitOutcome(BUDGET, SPENT, 'reset'))} and Reports keeps the overspend.` },
    { value: 'carry', label: 'Reduce next cycle’s budget', detail: `${example}${money(deficitOutcome(BUDGET, SPENT, 'carry'))}.` },
  ]

  const onChange = async (next: DeficitBehaviour) => {
    if (!user || !current || next === current || saving) return
    setSaving(true)
    setError(null)
    const { error: failed } = await supabase.from('profiles').update({ budget_deficit_behaviour: next }).eq('id', user.id)
    if (failed) setError(describeDataError(failed, { action: 'save', entity: 'setting' }))
    else await refreshProfile()
    setSaving(false)
  }

  return (
    <SettingsSection id="budgets" note="When you overspend">
      <fieldset className="space-y-3" disabled={saving || !current}>
        <legend className="sr-only">When you overspend</legend>
        {options.map((option) => (
          <label
            key={option.value}
            className={cn(
              'flex cursor-pointer items-start gap-3 rounded-md border px-4 py-3 has-focus-visible:ring-3 has-focus-visible:ring-ring',
              current === option.value ? 'border-primary bg-accent' : 'border-border hover:bg-surface-hover',
            )}
          >
            <input
              type="radio"
              name="budget_deficit_behaviour"
              value={option.value}
              checked={current === option.value}
              onChange={() => void onChange(option.value)}
              className="mt-0.5 size-4 shrink-0 accent-primary outline-none"
            />
            <span className="min-w-0">
              <span className="block text-sm font-medium">{option.label}</span>
              <span className="block text-meta text-ink-2">{option.detail}</span>
            </span>
          </label>
        ))}
      </fieldset>
      <FormError error={error} className="mt-0 px-0" />
      <p className="text-meta text-muted-foreground">Each budget has its own switch for money left over</p>
    </SettingsSection>
  )
}
