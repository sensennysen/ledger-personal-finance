import { test, afterEach } from 'node:test'
import assert from 'node:assert/strict'
import { UNREADABLE_AMOUNT, readAmount, sameAmount, showAmount, unreadableAmountMessage } from '../src/lib/amountText.ts'
import { DEFAULT_DISPLAY_FORMAT, setDisplayFormat } from '../src/lib/displayFormat.ts'
import { monthlyRateSchema } from '../src/lib/loanRate.ts'
import { accountSchema } from '../src/lib/accountSchema.ts'

const choose = (numberLocale) => setDisplayFormat({ ...DEFAULT_DISPLAY_FORMAT, numberLocale })
const reads = (cases) => {
  for (const [typed, expected] of Object.entries(cases)) assert.equal(readAmount(typed), expected, typed)
}
afterEach(() => setDisplayFormat(DEFAULT_DISPLAY_FORMAT))

test('the default format reads a point as the decimal and a comma as the thousands', () => {
  reads({ '12.50': '12.50', '1,234.50': '1234.50', '1,234': '1234', '1.234': '1.234', '.5': '0.5', '12.': '12', ' 400 ': '400', 0: '0', '012.5': '12.5', '1.00': '1.00' })
})

test('German reads a comma as the decimal and a point as the thousands', () => {
  choose('de-DE')
  reads({ '12,50': '12.50', '1.234,50': '1234.50', '1.234': '1234', '1.234.567,8': '1234567.8', ',5': '0.5', '12,': '12' })
})

test('French reads spaces as the thousands, whichever space was typed', () => {
  choose('fr-FR')
  reads({ '1 234,50': '1234.50', '1\u202f234,50': '1234.50', '1\u00a0234': '1234' })
})

test('other separators are read when they can mean only one thing', () => {
  reads({ '12,50': '12.50', '12,5': '12.5', '1.234,50': '1234.50', '0,458': '0.458' })
  choose('de-DE')
  reads({ '12.50': '12.50', '1,234.50': '1234.50', '0.458': '0.458', '1.2345': '1.2345' })
})

test('text that is no amount, or could be two, is refused instead of guessed', () => {
  for (const text of ['abc', '12abc', '1,2,3', '1.2.3', '-', '.', '1e5', '$5', '--5', 'NaN']) {
    assert.equal(readAmount(text), UNREADABLE_AMOUNT, text)
  }
  choose('fr-FR')
  reads({ '1.234': UNREADABLE_AMOUNT, '1,234': '1.234' })
})

test('a balance may be negative', () => {
  reads({ '-12.50': '-12.50', '−1,234': '-1234', '-0': '0' })
})

test('a saved amount shows in the chosen format, and reads back as itself', () => {
  assert.equal(showAmount('12.50'), '12.50')
  for (const locale of ['en-US', 'de-DE', 'fr-FR', 'ja-JP', 'zh-CN']) {
    choose(locale)
    for (const value of [0.5, 12.5, 1234.56, 1234567.89, -20.25, 400, 0.4583]) {
      assert.equal(Number(readAmount(showAmount(value))), value, `${locale} ${value}`)
    }
  }
  choose('de-DE')
  assert.equal(showAmount(1234.5), '1234,5')
  assert.equal(showAmount('0.00'), '0,00')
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
  assert.equal(unreadableAmountMessage(), 'Enter an amount like 1.234,50')
  assert.equal(monthlyRateSchema.safeParse(UNREADABLE_AMOUNT).error.issues[0].message, 'Enter a rate like 1,25')
  assert.equal(accountSchema.shape.balance.safeParse(UNREADABLE_AMOUNT).error.issues[0].message, 'Enter an amount like 1.234,50')
})
