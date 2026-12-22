export interface FirstRunStep {
  id: 'cycle' | 'account' | 'transaction'
  title: string
  description: string
}

/** The pay cycle comes first and is already set: it starts on the 1st until the user picks another day. */
export const FIRST_RUN_STEPS: FirstRunStep[] = [
  { id: 'cycle', title: 'Pay cycle starts on the 1st', description: 'Budgets follow this, not the calendar month' },
  { id: 'account', title: 'Add your first account', description: 'A bank account, cash, a card or a loan' },
  { id: 'transaction', title: 'Record something', description: 'Type an entry or import a CSV from your bank' },
]

export interface FirstRunProgress {
  hasAccount: boolean
  hasTransaction: boolean
}

export interface FirstRunStepStatus extends FirstRunStep {
  state: 'done' | 'next' | 'later'
}

/** Each step done, next or later. One step is next at a time, so the page never asks for two things. */
export function getStepStatus({ hasAccount, hasTransaction }: FirstRunProgress): FirstRunStepStatus[] {
  const done: Record<FirstRunStep['id'], boolean> = { cycle: true, account: hasAccount, transaction: hasTransaction }
  const next = FIRST_RUN_STEPS.find((step) => !done[step.id])?.id
  return FIRST_RUN_STEPS.map((step) => ({ ...step, state: done[step.id] ? 'done' : step.id === next ? 'next' : 'later' }))
}

/**
 * Whether Home is still the setup steps (LED-374): until the first entry, or until the user skips.
 * `known` is false while accounts and transactions load, and when either failed to: an answer that has
 * not arrived must not lock the nav (LED-95) or hide a Home that has figures to show.
 */
export function isSettingUp({ hasTransaction, dismissed, known }: { hasTransaction: boolean; dismissed: boolean; known: boolean }): boolean {
  return known && !dismissed && !hasTransaction
}
