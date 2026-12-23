import { entryAmountClass, entrySign, type EntryType } from '@/lib/entryAmount'
import { cn, formatCurrency } from '@/lib/utils'

/** An entry's amount: sign, color and figures by the one rule in entryAmount.ts. */
export function EntryAmount({ type, amount, currency, className }: { type: EntryType; amount: number; currency: string; className?: string }) {
  return (
    <span className={cn('money whitespace-nowrap', entryAmountClass(type), className)}>
      {entrySign(type)}{formatCurrency(Math.abs(amount), currency)}
    </span>
  )
}
