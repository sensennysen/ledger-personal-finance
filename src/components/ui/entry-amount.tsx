import { usePreferences } from '@/hooks/usePreferences'
import { entryAmountClass, entrySign, type EntryType } from '@/lib/entryAmount'
import { cn } from '@/lib/utils'

/** An entry's amount: sign, color and figures by the one rule in entryAmount.ts. */
export function EntryAmount({ type, amount, currency, className }: { type: EntryType; amount: number; currency: string; className?: string }) {
  const { formatAmount } = usePreferences()
  return (
    <span className={cn('money whitespace-nowrap', entryAmountClass(type), className)}>
      {entrySign(type)}{formatAmount(Math.abs(amount), currency)}
    </span>
  )
}
