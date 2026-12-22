import { DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { KindSwitch } from '@/components/transactions/KindSwitch'
import {
  TRANSACTION_KIND_DIALOG_TITLES,
  TRANSACTION_KIND_LABELS,
  type TransactionKind,
} from '@/components/transactions/transactionKinds'
import { useAccounts } from '@/hooks/useAccounts'
import { resolveEditTarget } from '@/lib/editTarget'
import { canChangeKind } from '@/lib/kindMenu'
import type { TransactionType } from '@/types'

function Title({ children }: { children: string }) {
  return (
    <DialogHeader className="shrink-0 border-border px-4 pt-4 pr-12 pb-1 sm:px-6 md:border-b md:pb-4">
      <DialogTitle>{children}</DialogTitle>
    </DialogHeader>
  )
}

interface TransactionEntryHeaderProps {
  kind: TransactionKind
  /** Overrides the kind's title, e.g. "Pay Car loan" on a loan's own page. */
  title?: string
  /** Swaps the form's kind while it keeps the shared fields. A payment has no switch: its form cannot be swapped safely. */
  onChangeKind?: (kind: TransactionKind) => void
}

/** A new transaction's title and, for the three plain kinds, the switch between them. */
export function TransactionEntryHeader({ kind, title, onChangeKind }: TransactionEntryHeaderProps) {
  return (
    <>
      <Title>{title ?? TRANSACTION_KIND_DIALOG_TITLES[kind]}</Title>
      {onChangeKind && canChangeKind(kind) && (
        <div className="shrink-0 px-4 pt-3 sm:px-6 md:pt-5">
          <KindSwitch value={kind} onChange={onChangeKind} />
        </div>
      )}
    </>
  )
}

/**
 * The edit dialog's title. A plain entry is "Edit transaction" and its kind switch is the
 * form's first control; a saved loan repayment or card payment states its kind here and has no
 * switch (LED-112). The target account's type decides, as it does inside the form.
 */
export function TransactionEditHeader({ type, toAccountId }: { type: TransactionType; toAccountId: string | null }) {
  const { accounts } = useAccounts()
  const target = resolveEditTarget(type === 'expense' ? toAccountId : null, accounts)
  const kind: TransactionKind | null =
    target === 'loan' ? 'loan-repayment' : target === 'card' ? 'card-payment' : null
  return <Title>{kind ? `Edit ${TRANSACTION_KIND_LABELS[kind].toLowerCase()}` : 'Edit transaction'}</Title>
}
