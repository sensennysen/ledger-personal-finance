import type { LoanPaymentAllocation, LoanPurchase } from '@/types'
import { addMonthsClamped, roundMoney } from './loanInstallments.ts'

export interface ItemizationGap {
  /** What the financed purchases still account for. */
  itemized: number
  /** Owed minus itemized: positive is debt with no schedule, negative is purchases the loan doesn't carry. */
  gap: number
}

/**
 * The loan balance and the purchases' remaining balances drift apart whenever the
 * balance is edited by hand. The purchase trigger adds `total_payable − paid` to the
 * loan, so a reconciled loan owes exactly the sum of what its purchases have left.
 */
export function getItemizationGap(
  owed: number,
  purchases: Pick<LoanPurchase, 'total_payable' | 'remaining_balance'>[],
): ItemizationGap {
  const itemized = roundMoney(
    purchases.reduce((sum, purchase) => sum + (purchase.remaining_balance ?? purchase.total_payable), 0),
  )
  const gap = roundMoney(owed - itemized)
  return { itemized, gap: Math.abs(gap) < 0.01 ? 0 : gap }
}

/** What "Add it as a purchase" fills in: the whole gap as the principal, interest-free until the user says otherwise. */
export function unitemisedPrefill(gap: number) {
  return { name: 'Unitemized loan balance', principal_amount: roundMoney(gap), monthly_interest_rate: 0 }
}

/**
 * The loan as the unitemised-purchase function leaves it: the gap comes off what the loan owes as the
 * purchase goes on, so the form's "owed after" starts from owed minus the gap.
 */
export function unitemisedLoanContext(context: LoanContext, gap: number): LoanContext {
  return { ...context, baseOwed: roundMoney(context.baseOwed - gap) }
}

export interface PurchaseProgressSplit {
  /** Opening progress imported as already paid, as a percent of total payable. */
  importedPct: number
  /** Repayments recorded through Ledger, as a percent of total payable. */
  repaidPct: number
  importedAmount: number
  repaidAmount: number
}

/** Opening progress is not money that moved through Ledger, so it gets its own segment. */
export function splitPurchaseProgress(
  purchase: Pick<LoanPurchase, 'total_payable' | 'opening_paid_amount' | 'paid_amount'>,
): PurchaseProgressSplit {
  const total = purchase.total_payable
  const importedAmount = roundMoney(Math.min(purchase.opening_paid_amount, total))
  const repaidAmount = roundMoney(Math.max(0, Math.min(total, purchase.paid_amount ?? importedAmount) - importedAmount))
  if (total <= 0) return { importedPct: 0, repaidPct: 0, importedAmount, repaidAmount }
  const importedPct = (importedAmount / total) * 100
  return { importedPct, repaidPct: Math.min(100 - importedPct, (repaidAmount / total) * 100), importedAmount, repaidAmount }
}

/**
 * Names the installment each repayment paid off. Payments land in date order on top of
 * the opening progress, and installments fill in order, so replaying the running total
 * against each installment's boundary recovers the number. A payment that crosses a
 * boundary names the range it covered.
 */
export function labelAllocationInstallments(
  purchases: Pick<LoanPurchase, 'id' | 'term_months' | 'monthly_installment' | 'total_payable' | 'opening_paid_amount'>[],
  allocations: Pick<LoanPaymentAllocation, 'id' | 'loan_purchase_id' | 'amount' | 'created_at' | 'transaction'>[],
): Map<string, string> {
  const labels = new Map<string, string>()
  const ordered = [...allocations].sort((left, right) =>
    (left.transaction?.date ?? '').localeCompare(right.transaction?.date ?? '') || left.created_at.localeCompare(right.created_at))

  for (const purchase of purchases) {
    // Installment i (1-based) is fully paid once the running total reaches boundary(i).
    const boundary = (number: number) => number >= purchase.term_months
      ? purchase.total_payable
      : roundMoney(purchase.monthly_installment * number)
    const installmentAt = (paid: number) => {
      for (let number = 1; number <= purchase.term_months; number += 1) {
        if (boundary(number) >= paid - 0.005) return number
      }
      return purchase.term_months
    }

    let paid = purchase.opening_paid_amount
    for (const allocation of ordered) {
      if (allocation.loan_purchase_id !== purchase.id) continue
      const first = installmentAt(paid + 0.01)
      paid = roundMoney(paid + allocation.amount)
      const last = installmentAt(paid)
      labels.set(allocation.id, first === last ? `Installment ${first}` : `Installments ${first}–${last}`)
    }
  }
  return labels
}

/**
 * What each repayment paid, by transaction: "Sofa · installment 5, Tablet · installment 1", the largest
 * share first, and "and N more" past three (LED-361).
 */
export function labelPaymentSplits(
  purchases: (Parameters<typeof labelAllocationInstallments>[0][number] & Pick<LoanPurchase, 'name'>)[],
  allocations: (Parameters<typeof labelAllocationInstallments>[1][number] & Pick<LoanPaymentAllocation, 'transaction_id'>)[],
  shown = 3,
): Map<string, string> {
  const names = new Map(purchases.map((purchase) => [purchase.id, purchase.name]))
  const installments = labelAllocationInstallments(purchases, allocations)
  const parts = new Map<string, string[]>()
  for (const allocation of [...allocations].sort((left, right) => right.amount - left.amount)) {
    const name = names.get(allocation.loan_purchase_id)
    if (!name) continue
    const installment = installments.get(allocation.id)?.toLowerCase()
    const list = parts.get(allocation.transaction_id) ?? []
    list.push(installment ? `${name} · ${installment}` : name)
    parts.set(allocation.transaction_id, list)
  }
  return new Map([...parts].map(([id, list]) => [
    id,
    list.slice(0, shown).join(', ') + (list.length > shown ? ` and ${list.length - shown} more` : ''),
  ]))
}

export interface PurchaseCostInput {
  principal: number
  installment: number
  termMonths: number
  firstDueDate: string
  installmentsPaid: number
}

export interface PurchaseCostPreview {
  totalPayable: number
  /** Total payable minus the sticker price: the cost of borrowing. */
  interest: number
  /** Interest as a percent of the purchase amount. */
  interestPct: number
  firstDate: string
  finalDate: string
  /** A balancing figure, as the schedule and the database compute it; it can differ from the rest. */
  finalInstallment: number
  openingPaidAmount: number
}

/** What a financed purchase will cost, using the same arithmetic the save path and the schedule use. */
export function getPurchaseCostPreview(input: PurchaseCostInput): PurchaseCostPreview | null {
  const { principal, installment, termMonths, firstDueDate, installmentsPaid } = input
  if (!(principal > 0) || !(installment > 0) || !Number.isInteger(termMonths) || termMonths < 1 || !firstDueDate) return null
  const totalPayable = roundMoney(installment * termMonths)
  const interest = roundMoney(totalPayable - principal)
  return {
    totalPayable,
    interest,
    interestPct: (interest / principal) * 100,
    firstDate: firstDueDate,
    finalDate: addMonthsClamped(firstDueDate, termMonths - 1),
    finalInstallment: roundMoney(totalPayable - installment * (termMonths - 1)),
    openingPaidAmount: roundMoney(Math.min(totalPayable, installment * Math.max(0, installmentsPaid || 0))),
  }
}

export interface LoanContext {
  /** What the loan owes without this purchase. */
  baseOwed: number
  /** Monthly installments of the loan's other active purchases. */
  baseMonthly: number
  /** How many other purchases are still being paid. */
  baseCount: number
  /** Repayments already applied to this purchase (edits only). */
  allocatedToThis: number
}

/** The loan after saving: the purchase trigger adds whatever is left to pay on it. */
export function getLoanEffect(context: LoanContext, preview: PurchaseCostPreview, installment: number) {
  const left = Math.max(0, preview.totalPayable - preview.openingPaidAmount - context.allocatedToThis)
  const active = left > 0
  return {
    owedAfter: roundMoney(context.baseOwed + left),
    monthlyAfter: roundMoney(context.baseMonthly + (active ? installment : 0)),
    countAfter: context.baseCount + (active ? 1 : 0),
  }
}
