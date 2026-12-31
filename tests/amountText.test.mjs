import { test, afterEach } from 'node:test'
import assert from 'node:assert/strict'
import { UNREADABLE_AMOUNT, readAmount, sameAmount, showAmount } from '../src/lib/amountText.ts'
import { DEFAULT_DISPLAY_FORMAT, setDisplayFormat } from '../src/lib/displayFormat.ts'
import { monthlyRateSchema } from '../src/lib/loanRate.ts'
import { accountSchema } from '../src/lib/accountSchema.ts'

// What typed text reads as, and how an amount shows in its box, is in shared/examples/amountText.json.

const choose = (numberLocale) => setDisplayFormat({ ...DEFAULT_DISPLAY_FORMAT, numberLocale })
afterEach(() => setDisplayFormat(DEFAULT_DISPLAY_FORMAT))

test('a saved amount reads back as itself in every format', () => {
  for (const locale of ['en-US', 'de-DE', 'fr-FR', 'ja-JP', 'zh-CN']) {
    choose(locale)
    for (const value of [0.5, 12.5, 1234.56, 1234567.89, -20.25, 400, 0.4583]) {
      assert.equal(Number(readAmount(showAmount(value))), value, `${locale} ${value}`)
    }
  }
})

test('a form value that is no number shows an empty box', () => {
  for (const value of ['', null, undefined, NaN, UNREADABLE_AMOUNT]) assert.equal(showAmount(value), '')
})

test('typed text stays until the form holds another amount', () => {
  assert.equal(sameAmount('12.5', '12.5'), true)
  assert.equal(sameAmount('12.5', 12.5), true)
  assert.equal(sameAmount('', null), true)
  assert.equal(sameAmount('12.5', 0), false)
  assert.equal(sameAmount(UNREADABLE_AMOUNT, UNREADABLE_AMOUNT), true)
  assert.equal(sameAmount(UNREADABLE_AMOUNT, 0), true)
  assert.equal(sameAmount(UNREADABLE_AMOUNT, 20), false)
})

test('a form refuses an unreadable amount and shows how to write one in the chosen format', () => {
  choose('de-DE')
  assert.equal(monthlyRateSchema.safeParse(UNREADABLE_AMOUNT).error.issues[0].message, 'Enter a rate like 1,25')
  assert.equal(accountSchema.shape.balance.safeParse(UNREADABLE_AMOUNT).error.issues[0].message, 'Enter an amount like 1.234,50')
})
