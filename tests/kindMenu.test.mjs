import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { canChangeKind, kindMenuItems } from '../src/lib/kindMenu.ts'

const money = (n) => `$${n.toFixed(2)}`
const acct = (over) => ({ id: over.name, name: over.name, type: 'checking', currency: 'USD', balance: 0, ...over })
const opts = { baseCurrency: 'USD', formatMoney: money }
const cash = acct({ name: 'Cash', balance: 500 })

test('with no liabilities the menu is the three primary kinds', () => {
  const items = kindMenuItems([cash], opts)
  assert.deepEqual(items.map((i) => i.kind), ['expense', 'income', 'transfer'])
  assert.ok(items.every((i) => i.group === 'primary'))
})

test('the primary kinds carry no description, only label and key cap (density pass 4a)', () => {
  const items = kindMenuItems([cash], opts)
  assert.deepEqual(items.map((i) => i.description), [undefined, undefined, undefined])
})

test('one loan is named with what it owes, several are counted', () => {
  const one = kindMenuItems([cash, acct({ name: 'Car', type: 'loan', balance: -8000 })], opts)
  assert.equal(one.find((i) => i.kind === 'loan-repayment').description, 'Car, $8000.00 owed')
  const two = kindMenuItems(
    [cash, acct({ name: 'Car', type: 'loan', balance: -8000 }), acct({ name: 'Phone', type: 'loan', balance: -500 })],
    opts,
  )
  assert.equal(two.find((i) => i.kind === 'loan-repayment').description, '2 loans, $8500.00 owed')
})

test('a repaid loan does not count, whether alone or alongside one still owed (LED-156)', () => {
  const repaid = acct({ name: 'Old car', type: 'loan', balance: 0 })
  const alone = kindMenuItems([cash, repaid], opts)
  assert.equal(alone.find((i) => i.kind === 'loan-repayment').description, undefined)
  const mixed = kindMenuItems([cash, repaid, acct({ name: 'Phone', type: 'loan', balance: -500 })], opts)
  assert.equal(mixed.find((i) => i.kind === 'loan-repayment').description, 'Phone, $500.00 owed')
})

test('loan and card items sit in the liabilities group after the primary kinds', () => {
  const items = kindMenuItems(
    [cash, acct({ name: 'Car', type: 'loan', balance: -100 }), acct({ name: 'Visa', type: 'credit_card', balance: -50 })],
    opts,
  )
  assert.deepEqual(items.map((i) => [i.kind, i.group]), [
    ['expense', 'primary'],
    ['income', 'primary'],
    ['transfer', 'primary'],
    ['card-payment', 'liabilities'],
    ['loan-repayment', 'liabilities'],
  ])
})

test('one card is named, several are counted', () => {
  const visa = acct({ name: 'BPI Rewards Visa', type: 'credit_card', balance: -1240 })
  const one = kindMenuItems([cash, visa], opts)
  assert.equal(one.find((i) => i.kind === 'card-payment').description, 'BPI Rewards Visa, $1240.00 due')
  const two = kindMenuItems([cash, visa, acct({ name: 'Amex', type: 'credit_card', balance: -60 })], opts)
  assert.equal(two.find((i) => i.kind === 'card-payment').description, '2 cards, $1300.00 due')
})

test('a card with a zero balance does not count and does not show the item alone', () => {
  const items = kindMenuItems([cash, acct({ name: 'Visa', type: 'credit_card', balance: 0 })], opts)
  assert.ok(!items.some((i) => i.kind === 'card-payment'))
  const mixed = kindMenuItems(
    [cash, acct({ name: 'Visa', type: 'credit_card', balance: 0 }), acct({ name: 'Amex', type: 'credit_card', balance: -60 })],
    opts,
  )
  assert.equal(mixed.find((i) => i.kind === 'card-payment').description, 'Amex, $60.00 due')
})

test('a single card or loan says what it asks for next and when (LED-377)', () => {
  const accounts = [cash, acct({ name: 'Car', type: 'loan', balance: -8000 }), acct({ name: 'Visa', type: 'credit_card', balance: -1240 })]
  const nextPayment = (id) => (id === 'Car' ? { amount: 456, due: 'due Apr 15' } : { amount: 985.92, due: 'due Jan 10' })
  const items = kindMenuItems(accounts, { ...opts, nextPayment })
  assert.equal(items.find((i) => i.kind === 'loan-repayment').description, 'Car, $456.00 due Apr 15')
  assert.equal(items.find((i) => i.kind === 'card-payment').description, 'Visa, $985.92 due Jan 10')
})

test('visibility flags hide their own item', () => {
  const accounts = [cash, acct({ name: 'Car', type: 'loan', balance: -100 }), acct({ name: 'Visa', type: 'credit_card', balance: -50 })]
  const noLoan = kindMenuItems(accounts, { ...opts, showLoanRepayment: false })
  assert.ok(!noLoan.some((i) => i.kind === 'loan-repayment'))
  assert.ok(noLoan.some((i) => i.kind === 'card-payment'))
  const noCard = kindMenuItems(accounts, { ...opts, showCardPayment: false })
  assert.ok(noCard.some((i) => i.kind === 'loan-repayment'))
  assert.ok(!noCard.some((i) => i.kind === 'card-payment'))
})

test('a loan in another currency is left out of the sentence, not summed', () => {
  const items = kindMenuItems([cash, acct({ name: 'Euro loan', type: 'loan', currency: 'EUR', balance: -900 })], opts)
  assert.equal(items.find((i) => i.kind === 'loan-repayment').description, undefined)
})

test('the menu component renders the list and hard-codes no kind labels', () => {
  const source = readFileSync(new URL('../src/components/transactions/TransactionKindMenu.tsx', import.meta.url), 'utf8')
  assert.match(source, /useKindMenuItems\(/)
  for (const label of ['Loan repayment', 'Card payment', 'Money spent from an account']) {
    assert.ok(!source.includes(label), `${label} should come from kindMenuItems`)
  }
})

test('every kind has the same neutral tile, so color never stands for a kind (LED-364)', () => {
  const src = readFileSync(new URL('../src/components/transactions/kindVisuals.ts', import.meta.url), 'utf8')
  assert.equal(src.match(/tile: 'bg-muted', color: 'text-ink-2'/g)?.length, 5)
  assert.doesNotMatch(src, /--primary|bg-primary|text-primary|text-gold/)
})

test('below md the menu is a bottom sheet fed by the same list', () => {
  const source = readFileSync(new URL('../src/components/transactions/TransactionKindMenu.tsx', import.meta.url), 'utf8')
  assert.equal(source.match(/useKindMenuItems\(/g).length, 1, 'both surfaces must share one call')
  assert.match(source, /useMediaQuery\('\(max-width: 767px\)'\)/)
  assert.match(source, /<SheetContent\s+side="bottom"/)
  assert.match(source, /min-h-14/)
  // Both surfaces read the same groups.
  assert.equal(source.match(/groups\.(?:map|flatMap)\(/g).length, 2)
})

test('E / I / T map to the three primary kinds and nothing else', async () => {
  const { KIND_SHORTCUTS, kindForShortcut } = await import('../src/lib/kindMenu.ts')
  assert.deepEqual({ ...KIND_SHORTCUTS }, { expense: 'E', income: 'I', transfer: 'T' })
  assert.equal(kindForShortcut('e'), 'expense')
  assert.equal(kindForShortcut('I'), 'income')
  assert.equal(kindForShortcut('t'), 'transfer')
  assert.equal(kindForShortcut('l'), null)
  assert.equal(kindForShortcut('c'), null)
})

test('only the primary kinds carry a key cap', () => {
  const items = kindMenuItems(
    [cash, acct({ name: 'Car', type: 'loan', balance: -100 }), acct({ name: 'Visa', type: 'credit_card', balance: -50 })],
    opts,
  )
  assert.deepEqual(items.map((i) => i.shortcut), ['E', 'I', 'T', undefined, undefined])
})

test('the dropdown renders key caps and the sheet does not', () => {
  const source = readFileSync(new URL('../src/components/transactions/TransactionKindMenu.tsx', import.meta.url), 'utf8')
  const sheetPart = source.slice(source.indexOf('if (compact)'), source.indexOf('<DropdownMenu open'))
  assert.ok(!sheetPart.includes('shortcut'), 'the sheet must not show key caps')
  assert.match(source, /<DropdownMenuShortcut/)
})

test('the search palette reads the shared mapping instead of its own letters', () => {
  const source = readFileSync(new URL('../src/components/search/SearchPalette.tsx', import.meta.url), 'utf8')
  assert.match(source, /import \{ KIND_SHORTCUTS \} from '@\/lib\/kindMenu'/)
  assert.ok(!/key: '[EIT]'/.test(source))
})

const loan = acct({ name: 'Car', type: 'loan', balance: -100 })
const visa = acct({ name: 'Visa', type: 'credit_card', balance: -50 })

test('the kind switch is offered on the three primary kinds only', () => {
  assert.equal(canChangeKind('expense'), true)
  assert.equal(canChangeKind('income'), true)
  assert.equal(canChangeKind('transfer'), true)
  assert.equal(canChangeKind('loan-repayment'), false)
  assert.equal(canChangeKind('card-payment'), false)
})

test('the entry header has no subtitle and switches kind in place (LED-376)', () => {
  const source = readFileSync(new URL('../src/components/transactions/TransactionEntryHeader.tsx', import.meta.url), 'utf8')
  for (const text of ['Money spent from an account', 'Move money between accounts', 'type locked', 'kindDialogSubtitle']) {
    assert.ok(!source.includes(text), `${text} should be gone`)
  }
  assert.match(source, /<KindSwitch/)
})

test('every create dialog renders the entry header and swaps kind without remounting the form', () => {
  for (const file of ['components/layout/AppLayout.tsx', 'pages/TransactionsPage.tsx', 'pages/AccountTransactionsPage.tsx']) {
    const source = readFileSync(new URL(`../src/${file}`, import.meta.url), 'utf8')
    assert.match(source, /<TransactionEntryHeader/, file)
    assert.match(source, /onChangeKind=\{setTransactionKind\}/, file)
    assert.ok(!/TRANSACTION_KIND_DIALOG_TITLES/.test(source), `${file} should not title its own dialog`)
  }
})

test('both edit dialogs use the edit header, and the form offers only the three plain kinds', () => {
  for (const file of ['pages/TransactionsPage.tsx', 'pages/AccountTransactionsPage.tsx']) {
    const source = readFileSync(new URL(`../src/${file}`, import.meta.url), 'utf8')
    assert.match(source, /<TransactionEditHeader/, file)
    assert.ok(!source.includes('Edit Transaction'), `${file} should not title the edit dialog itself`)
  }
  const form = readFileSync(new URL('../src/components/transactions/TransactionForm.tsx', import.meta.url), 'utf8')
  assert.match(form, /canChangeSavedKind\(editTarget\)/)
  assert.match(form, /applyKindChange\(form\.getValues\(\), kind\)/)
  const kindSwitch = readFileSync(new URL('../src/components/transactions/KindSwitch.tsx', import.meta.url), 'utf8')
  assert.match(kindSwitch, /\['expense', 'income', 'transfer'\] as const/)
})
