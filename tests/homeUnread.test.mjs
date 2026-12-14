import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

// LED-350: a failed read with nothing to show is unknown, not zero, so Home never shows it as $0.00 or "no transactions".
const page = readFileSync(new URL('../src/pages/DashboardPage.tsx', import.meta.url), 'utf8')
const card = (name) => readFileSync(new URL(`../src/components/dashboard/${name}.tsx`, import.meta.url), 'utf8')

const CARDS = [
  'DashboardRecentTransactionsCard',
  'DashboardCashFlowChart',
  'DashboardCategoryPieCard',
  'DashboardUpcomingBillsCard',
  'DashboardCashFlowForecastCard',
]

for (const name of CARDS) {
  test(`${name} says it couldn't load before it says it is empty`, () => {
    const source = card(name)
    const unread = source.indexOf(') : unavailable ? (')
    assert.ok(unread > 0, 'no unavailable branch')
    assert.match(source.slice(unread, unread + 300), /Couldn't load/)
  })

  test(`Home passes ${name} whether its read failed`, () => {
    const at = page.indexOf(`<${name}`)
    assert.ok(at > 0)
    assert.match(page.slice(at, page.indexOf('/>', at)), /unavailable=\{/)
  })
}

test('the three summary figures show a dash, not zero, when their source failed', () => {
  assert.match(page, /value=\{accountsUnread \? UNREAD : formatCurrency\(stats\.totalBalance/)
  assert.match(page, /value=\{txUnread \? UNREAD : formatCurrency\(stats\.income/)
  assert.match(page, /value=\{txUnread \? UNREAD : formatCurrency\(stats\.expenses/)
  assert.match(page, /accountsUnread \? UNREAD : formatCurrency\(stats\.totalBalance,currency\)/)
  assert.match(page, /txUnread\?UNREAD:formatCurrency\(item\.value,currency\)/)
})
