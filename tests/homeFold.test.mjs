import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

// Home on phones (LED-202, reworked in LED-365): the lead chart is shorter, long lists are cut and link on, and the
// warning sits right under the lead card.
const read = (path) => readFileSync(new URL(`../src/${path}`, import.meta.url), 'utf8')

test('the lead chart is shorter on phones only, loading and loaded alike', () => {
  const chart = read('components/dashboard/DashboardSpendingCard.tsx')
  assert.match(chart, /const chartHeight = 'h-44 md:h-68'/)
  assert.equal(chart.split('${chartHeight}').length - 1, 3)
})

test('phones cut each list and link to the rest', () => {
  const limits = { DashboardComingUpCard: 4, DashboardBudgetProgressCard: 3, DashboardCategoryCard: 6 }
  for (const [name, limit] of Object.entries(limits)) {
    const card = read(`components/dashboard/${name}.tsx`)
    assert.match(card, new RegExp(`const PHONE_LIMIT = ${limit}\\b`), name)
    assert.match(card, /index >= PHONE_LIMIT/, name)
    assert.match(card, /<CardLink to=/, name)
  }
  assert.match(read('components/dashboard/DashboardRecentTransactionsCard.tsx'), /const PHONE_ROWS = 5\b/)
})

test('the warning follows the first card on phones and leads from md', () => {
  const page = read('pages/DashboardPage.tsx')
  assert.match(page, /<DashboardAlertBanner[^>]*order-10 col-span-full md:order-2/)
  assert.ok(page.indexOf('<DashboardSpendingCard') < page.indexOf('<DashboardAlertBanner'))
})

test('the net worth card renders a notice wrapper only when there is a notice', () => {
  const card = read('components/dashboard/DashboardNetWorthCard.tsx')
  assert.match(card, /stats\.excludedCurrencies\.length > 0 && <div className="mt-2"><UnratedCurrencyNotice/)
  assert.match(card, /stats\.excludedFlowCurrencies\.length > 0 && <div className="mt-2"><UnratedCurrencyNotice/)
})
