import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { TRANSACTION_KIND_LABELS, type TransactionKind } from '@/components/transactions/transactionKinds'

const KINDS = ['expense', 'income', 'transfer'] as const

/** Expense, income or transfer, changed in place: the fields all three share keep what was typed. */
export function KindSwitch({ value, onChange }: { value: TransactionKind; onChange: (kind: TransactionKind) => void }) {
  return (
    <Tabs value={value} onValueChange={(next) => { if (next !== value) onChange(next as TransactionKind) }}>
      <TabsList aria-label="Kind of transaction" className="h-10 w-full max-md:h-13">
        {KINDS.map((kind) => <TabsTrigger key={kind} value={kind}>{TRANSACTION_KIND_LABELS[kind]}</TabsTrigger>)}
      </TabsList>
    </Tabs>
  )
}
