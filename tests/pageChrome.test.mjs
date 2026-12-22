import { test } from 'node:test'
import assert from 'node:assert/strict'
import { resolveHeaderMeta, resolvePhoneMeta } from '../src/lib/pageChrome.ts'

test('cycle-driven screens show the stepper', () => {
  for (const path of ['/', '/transactions', '/budgets', '/reports']) {
    assert.equal(resolveHeaderMeta(path).showStepper, true, path)
  }
})

test('screens that do not follow the cycle hide it', () => {
  for (const path of [
    '/accounts',
    '/categories',
    '/settings',
    '/thirteenth-month',
    '/accounts/abc',
    '/more',
  ]) {
    assert.equal(resolveHeaderMeta(path).showStepper, false, path)
  }
})

test('titles match the destination labels', () => {
  assert.equal(resolveHeaderMeta('/').title, 'Home')
  assert.equal(resolveHeaderMeta('/transactions').title, 'Activity')
  assert.equal(resolveHeaderMeta('/thirteenth-month').title, 'Reports')
  assert.equal(resolveHeaderMeta('/more').title, 'More')
  assert.equal(resolveHeaderMeta('/accounts/abc').title, 'Account')
})

test('unknown paths say the page was not found, without a stepper', () => {
  assert.deepEqual(resolveHeaderMeta('/nope'), {
    title: 'Page not found',
    showStepper: false,
    titleIsHeading: true,
  })
})

test('account detail leaves the visible heading to the page', () => {
  assert.equal(resolveHeaderMeta('/accounts/abc').titleIsHeading, false)
  assert.equal(resolveHeaderMeta('/accounts').titleIsHeading, true)
})

test('the Budgets goals view hides the stepper; the budgets view keeps it', () => {
  assert.equal(resolveHeaderMeta('/budgets', '?view=goals').showStepper, false)
  assert.equal(resolveHeaderMeta('/budgets', '?view=budgets').showStepper, true)
  assert.equal(resolveHeaderMeta('/budgets', '').showStepper, true)
  assert.equal(resolveHeaderMeta('/transactions', '?view=goals').showStepper, true)
})

test('Reports on a custom range hides the stepper', () => {
  assert.equal(resolveHeaderMeta('/reports', '?from=2026-01-01&to=2026-03-31').showStepper, false)
  assert.equal(resolveHeaderMeta('/reports', '?from=2026-03-31&to=2026-01-01').showStepper, true)
})

test('Home is titled for setup until the first entry', () => {
  assert.deepEqual(resolveHeaderMeta('/', '', { settingUp: true }), { title: 'Set up Ledger', showStepper: false, titleIsHeading: true })
  assert.equal(resolveHeaderMeta('/budgets', '', { settingUp: true }).title, 'Budgets')
})

test('pages that phones open from More lead back to it, on phones only', () => {
  for (const path of ['/categories', '/reports', '/thirteenth-month', '/settings']) {
    assert.deepEqual(resolveHeaderMeta(path).back, { to: '/more', label: 'More', phoneOnly: true }, path)
  }
  assert.equal(resolveHeaderMeta('/budgets').back, undefined)
  assert.equal(resolveHeaderMeta('/accounts/abc').back.phoneOnly, undefined)
})

test('on a phone a section of Settings is a page under Settings', () => {
  const meta = resolvePhoneMeta('/settings', '', { hash: '#exchange-rates' })
  assert.equal(meta.title, 'Exchange rates')
  assert.equal(meta.back.to, '/settings')
  assert.equal(resolvePhoneMeta('/settings', '', { hash: '#browser-storage' }).title, 'This device')
  assert.equal(resolvePhoneMeta('/settings', '', { hash: '#nope' }).title, 'Settings')
  assert.equal(resolvePhoneMeta('/reports', '', { hash: '#budgets' }).title, 'Reports')
})
