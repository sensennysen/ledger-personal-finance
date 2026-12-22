import { test } from 'node:test'
import assert from 'node:assert/strict'
import { reportTabHref, resolveReportTab } from '../src/lib/reportTabs.ts'

test('the address opens its tab, and anything else is Overview', () => {
  assert.equal(resolveReportTab('analytics'), 'analytics')
  for (const view of ['overview', 'thirteenth', 'nope', '', null, undefined]) assert.equal(resolveReportTab(view), 'overview')
})

test('Overview and Analytics keep the picked dates between them', () => {
  assert.equal(reportTabHref('analytics', '?from=2026-01-01&to=2026-03-31'), '/reports?view=analytics&from=2026-01-01&to=2026-03-31')
  assert.equal(reportTabHref('overview', '?view=analytics&from=2026-01-01&to=2026-03-31'), '/reports?from=2026-01-01&to=2026-03-31')
  assert.equal(reportTabHref('overview', '?view=analytics'), '/reports')
  assert.equal(reportTabHref('thirteenth', '?from=2026-01-01&to=2026-03-31'), '/thirteenth-month')
})
