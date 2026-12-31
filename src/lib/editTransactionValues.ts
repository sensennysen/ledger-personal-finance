import type { Transaction } from '@/types'

/**
 * What the form holds when an entry is opened to edit it. The form is saved as a whole, so a field
 * that is missing here comes back empty: a test keeps this list to the fields of the form (LED-415).
 */
export function editTransactionValues(tx: Transaction) {
  return {
    type: tx.type,
    account_id: tx.account_id,
    to_account_id: tx.to_account_id,
    category_id: tx.category_id,
    subcategory_id: tx.subcategory_id,
    amount: tx.amount,
    currency: tx.currency,
    exchange_rate: tx.exchange_rate ?? 1,
    destination_amount: tx.destination_amount ?? null,
    description: tx.description,
    notes: tx.notes,
    date: tx.date,
    transfer_fee: tx.transfer_fee,
    is_recurring: tx.is_recurring,
    recurrence_interval: tx.recurrence_interval,
    recurrence_end_date: tx.recurrence_end_date,
    receipt_url: tx.receipt_url,
    tags: tx.tags ?? [],
    goal_id: tx.goal_id ?? null,
  }
}
