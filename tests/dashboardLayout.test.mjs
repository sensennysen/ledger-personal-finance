import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  DEFAULT_WIDGET_ORDER,
  HOME_ORDER,
  LEGACY_WIDGETS_KEY,
  LEGACY_WIDGET_ORDER_KEY,
  hiddenToWidgets,
  legacyHiddenUpload,
  normalizeOrder,
  widgetSpans,
  widgetsToHidden,
} from '../src/lib/dashboardLayout.ts'

test('an account that stored nothing shows every widget', () => {
  for (const stored of [null, undefined, [], 'stats']) {
    assert.ok(Object.values(hiddenToWidgets(stored)).every(Boolean))
  }
})

test('the stored list hides exactly the widgets it names, and ignores unknown names', () => {
  const widgets = hiddenToWidgets(['stats', 'quickAdd', 'notAWidget'])
  assert.equal(widgets.stats, false)
  assert.equal(widgets.quickAdd, false)
  assert.equal(widgets.budgets, true)
  assert.deepEqual(widgetsToHidden(widgets), ['stats', 'quickAdd'])
})

test('hidden and shown round-trip', () => {
  const hidden = ['categoryPie', 'savingsGoals']
  assert.deepEqual(widgetsToHidden(hiddenToWidgets(hidden)).sort(), [...hidden].sort())
})

test('the old browser key uploads the widgets it turned off', () => {
  assert.deepEqual(legacyHiddenUpload(JSON.stringify({ stats: false, budgets: true, creditCards: false, bogus: false })), ['stats', 'creditCards'])
})

test('an old key with nothing turned off, or unreadable, uploads nothing', () => {
  assert.equal(legacyHiddenUpload(null), null)
  assert.equal(legacyHiddenUpload('{oops'), null)
  assert.equal(legacyHiddenUpload('[]'), null)
  assert.equal(legacyHiddenUpload(JSON.stringify({ stats: true })), null)
})

test('the order keeps known widgets and appends the missing ones', () => {
  assert.deepEqual(normalizeOrder(null), HOME_ORDER)
  const order = normalizeOrder(['budgets', 'bogus', 'stats'])
  assert.deepEqual(order.slice(0, 2), ['budgets', 'stats'])
  assert.equal(order.length, HOME_ORDER.length)
})

test('an account still holding the database default gets the designed order; a chosen one is kept (LED-365)', () => {
  assert.deepEqual(normalizeOrder([...DEFAULT_WIDGET_ORDER]), HOME_ORDER)
  const chosen = [...DEFAULT_WIDGET_ORDER].reverse()
  assert.deepEqual(normalizeOrder(chosen), chosen.filter((key) => key !== 'cashflowForecast'))
})

test('cards fill every row of twelve, in any order and with any of them hidden (LED-365)', () => {
  assert.deepEqual(widgetSpans(HOME_ORDER), { cashflowChart: 8, stats: 4, upcomingBills: 5, budgets: 4, creditCards: 3, recentTransactions: 7, categoryPie: 5 })
  assert.deepEqual(widgetSpans(HOME_ORDER.filter((key) => key !== 'creditCards')), { cashflowChart: 8, stats: 4, upcomingBills: 8, budgets: 4, recentTransactions: 7, categoryPie: 5 })
  assert.deepEqual(widgetSpans(['budgets']), { budgets: 12 })
  for (let mask = 1; mask < 128; mask++) {
    const spans = widgetSpans(HOME_ORDER.filter((_, index) => mask & (1 << index)))
    assert.equal(Object.values(spans).reduce((a, b) => a + b, 0) % 12, 0)
  }
})

test('the old keys are the ones the storage notice lists', () => {
  assert.equal(LEGACY_WIDGETS_KEY, 'ledger-dashboard-widgets')
  assert.equal(LEGACY_WIDGET_ORDER_KEY, 'ledger-dashboard-widget-order')
})
