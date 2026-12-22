import type { UseFormReturn } from 'react-hook-form'
import { RECURRING_INTERVALS, type RecurringInterval } from '@/lib/recurringTransactions'
import { FormControl, FormField, FormItem, FormLabel } from '@/components/ui/form'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import type { TransactionFormInput, TransactionFormValues } from '@/components/transactions/transactionFormSchema'

const NEVER = 'never'
const INTERVAL_LABELS: Record<RecurringInterval, string> = {
  daily: 'Daily',
  weekly: 'Weekly',
  biweekly: 'Every two weeks',
  monthly: 'Monthly',
  quarterly: 'Quarterly',
  yearly: 'Yearly',
}

/** One choice for "does it repeat, and how often": it sets both saved fields. */
export function TransactionRepeatsField({ form, isRecurring }: {
  form: UseFormReturn<TransactionFormInput, unknown, TransactionFormValues>
  isRecurring: boolean
}) {
  return (
    <FormField
      control={form.control}
      name="recurrence_interval"
      render={({ field }) => (
        <FormItem>
          <FormLabel>Repeats</FormLabel>
          <Select
            modal={false}
            value={isRecurring ? (field.value ?? '') : NEVER}
            onValueChange={(value) => {
              form.setValue('is_recurring', value !== NEVER)
              field.onChange(value === NEVER ? null : value)
              if (value === NEVER) form.setValue('recurrence_end_date', null)
            }}
          >
            <FormControl>
              <SelectTrigger>
                <SelectValue>
                  {!isRecurring ? 'Never' : field.value ? INTERVAL_LABELS[field.value] : 'Choose how often'}
                </SelectValue>
              </SelectTrigger>
            </FormControl>
            <SelectContent alignItemWithTrigger={false} align="start">
              <SelectItem value={NEVER}>Never</SelectItem>
              {RECURRING_INTERVALS.map((interval) => (
                <SelectItem key={interval} value={interval}>{INTERVAL_LABELS[interval]}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </FormItem>
      )}
    />
  )
}

export function TransactionEndDateField({ form }: { form: UseFormReturn<TransactionFormInput, unknown, TransactionFormValues> }) {
  return (
    <FormField
      control={form.control}
      name="recurrence_end_date"
      render={({ field }) => (
        <FormItem>
          <FormLabel>Repeats until <span className="font-normal text-muted-foreground">(optional)</span></FormLabel>
          <FormControl>
            <Input type="date" value={field.value ?? ''} onChange={(event) => field.onChange(event.target.value || null)} />
          </FormControl>
        </FormItem>
      )}
    />
  )
}
