import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

// LED-350: a failed read with nothing to show is unknown, not zero, so Home never shows it as $0.00 or "no transactions".
const page = readFileSync(new URL('../src/pages/DashboardPage.tsx', import.meta.url), 'utf8')
const card = (name) => readFileSync(new URL(`../src/components/dashboard/${name}.tsx`, import.meta.url), 'utf8')

const CARDS = [
  'DashboardRecentTransactionsCard',
  'DashboardCategoryCard',
  'DashboardComingUpCard',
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

test('the headline figures show a dash, not zero, when their source failed', () => {
  const netWorth = card('DashboardNetWorthCard')
  assert.match(netWorth, /accountsUnread \? UNREAD : formatCurrency\(stats\.totalBalance/)
  assert.match(netWorth, /txUnread \? UNREAD : value/)
  assert.match(netWorth, /txUnread \? UNREAD : formatCurrency\(stats\.net/)
  assert.match(netWorth, /isCurrentMonth && !accountsUnread && !txUnread && \(/)
  const spending = card('DashboardSpendingCard')
  assert.match(spending, /unavailable \? <span className="text-muted-foreground">—<\/span>/)
  assert.match(spending, /unavailable \? "Couldn't load your transactions"/)
  for (const flag of ['accountsUnread', 'txUnread']) assert.match(page, new RegExp(`${flag}=\\{${flag}\\}`))
  assert.match(page, /<DashboardSpendingCard[\s\S]*?unavailable=\{txUnread\}/)
})
