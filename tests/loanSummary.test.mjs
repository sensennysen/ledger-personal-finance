import { test } from 'node:test'
import assert from 'node:assert/strict'
import { getItemizationGap, getLoanEffect, getPurchaseCostPreview, unitemisedLoanContext, unitemisedPrefill } from '../src/lib/loanSummary.ts'

test('sub-cent drift is not a disagreement', () => {
  assert.equal(getItemizationGap(100.004, [{ total_payable: 100, remaining_balance: 100 }]).gap, 0)
})

test('an unenriched purchase counts its full total', () => {
  assert.equal(getItemizationGap(300, [{ total_payable: 300 }]).gap, 0)
})

const warrantyCost = { principal: 2400, installment: 130, termMonths: 24, firstDueDate: '2026-10-15', installmentsPaid: 10 }

test('the cost of borrowing is named: $720 on $2,400 at 1.25% flat over 24 months', () => {
  const r = getPurchaseCostPreview(warrantyCost)
  assert.equal(r.totalPayable, 3120)
  assert.equal(r.interest, 720)
  assert.equal(r.interestPct, 30)
  assert.equal(r.openingPaidAmount, 1300)
})

test('the schedule preview runs from the first due date to the last', () => {
  const r = getPurchaseCostPreview(warrantyCost)
  assert.equal(r.firstDate, '2026-10-15')
  assert.equal(r.finalDate, '2028-09-15')
  assert.equal(r.finalInstallment, 130)
})

test('a month-end first due date is clamped in the final date', () => {
  assert.equal(getPurchaseCostPreview({ ...warrantyCost, firstDueDate: '2026-01-31', termMonths: 2 }).finalDate, '2026-02-28')
})

test('nothing to preview until amount, installment and term are usable', () => {
  assert.equal(getPurchaseCostPreview({ ...warrantyCost, principal: 0 }), null)
  assert.equal(getPurchaseCostPreview({ ...warrantyCost, installment: NaN }), null)
  assert.equal(getPurchaseCostPreview({ ...warrantyCost, termMonths: 0 }), null)
  assert.equal(getPurchaseCostPreview({ ...warrantyCost, termMonths: 2.5 }), null)
})

test('opening progress never exceeds the total payable', () => {
  assert.equal(getPurchaseCostPreview({ ...warrantyCost, installmentsPaid: 30 }).openingPaidAmount, 3120)
})

test('adding a purchase raises what the loan owes and the monthly obligation', () => {
  const preview = getPurchaseCostPreview(warrantyCost)
  const r = getLoanEffect({ baseOwed: 8940, baseMonthly: 620, baseCount: 1, allocatedToThis: 0 }, preview, 130)
  assert.deepEqual(r, { owedAfter: 10760, monthlyAfter: 750, countAfter: 2 })
})

test('editing counts repayments already applied to the purchase', () => {
  const preview = getPurchaseCostPreview({ ...warrantyCost, installmentsPaid: 0 })
  const r = getLoanEffect({ baseOwed: 6720, baseMonthly: 480, baseCount: 1, allocatedToThis: 520 }, preview, 130)
  assert.equal(r.owedAfter, 9320)
})

test('a fully paid purchase adds nothing to the monthly obligation', () => {
  const preview = getPurchaseCostPreview({ ...warrantyCost, installmentsPaid: 24 })
  const r = getLoanEffect({ baseOwed: 1000, baseMonthly: 480, baseCount: 1, allocatedToThis: 0 }, preview, 130)
  assert.deepEqual(r, { owedAfter: 1000, monthlyAfter: 480, countAfter: 1 })
})

test('the unitemised purchase is prefilled with the whole gap, interest-free', () => {
  assert.deepEqual(unitemisedPrefill(400), { name: 'Unitemized loan balance', principal_amount: 400, monthly_interest_rate: 0 })
  assert.equal(unitemisedPrefill(400.004).principal_amount, 400)
})

// Figures observed from public.add_unitemised_purchase on the local database (loan owing 8,940
// with purchases accounting for 8,540): the loan owes itemised + the new purchase's remaining balance.
test('the form preview matches what add_unitemised_purchase leaves owed', () => {
  const base = { baseOwed: 8940, baseMonthly: 0, baseCount: 0, allocatedToThis: 0 }
  const context = unitemisedLoanContext(base, 400)
  assert.equal(context.baseOwed, 8540)
  const at = (installment, months) => getLoanEffect(context, getPurchaseCostPreview({ principal: 400, installment, termMonths: months, firstDueDate: '2026-10-01', installmentsPaid: 0 }), installment).owedAfter
  assert.equal(at(100, 4), 8940) // interest-free: the loan still owes 8,940
  assert.equal(at(110, 4), 8980) // 40 of interest: 8,540 + 440
})
