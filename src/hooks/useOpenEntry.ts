import { useCallback, useLayoutEffect, useRef } from 'react'
import { useEntryDetail } from '@/contexts/EntryContext'
import { inferTransactionKind } from '@/components/transactions/transactionKinds'
import { transactionNeedsReview } from '@/hooks/useTransactions.helpers'
import type { Transaction } from '@/types'

interface EntryHandlers {
  onEdit: (tx: Transaction) => void
  onDelete: (id: string) => Promise<void>
  onSplit?: (tx: Transaction) => void
  onSaveTemplate?: (tx: Transaction) => void
  onMarkReviewed?: (tx: Transaction) => void
}

/**
 * Opens an entry's detail with everything the page can do to it. The function keeps its identity while the handlers
 * change, so the rows of a long list, which are memoised, don't render again with the page (LED-164).
 */
export function useOpenEntry(handlers: EntryHandlers): (tx: Transaction) => void {
  const openDetail = useEntryDetail()
  const latest = useRef(handlers)
  useLayoutEffect(() => { latest.current = handlers })
  return useCallback((tx: Transaction) => {
    if (!openDetail) return latest.current.onEdit(tx)
    const { onSplit, onSaveTemplate, onMarkReviewed } = latest.current
    // A transfer or a payment has no spending to split (M-07).
    const kind = inferTransactionKind(tx.type, tx.to_account_id, tx.to_account?.type)
    const canSplit = tx.type !== 'transfer' && kind !== 'card-payment' && kind !== 'loan-repayment'
    openDetail(tx, {
      onEdit: () => latest.current.onEdit(tx),
      onDelete: () => void latest.current.onDelete(tx.id),
      onSplit: onSplit && canSplit ? () => onSplit(tx) : undefined,
      onSaveTemplate: onSaveTemplate ? () => onSaveTemplate(tx) : undefined,
      onMarkReviewed: onMarkReviewed && transactionNeedsReview(tx) ? () => onMarkReviewed(tx) : undefined,
    })
  }, [openDetail])
}
