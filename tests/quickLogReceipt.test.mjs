import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { receiptImageUrl } from '../supabase/functions/_shared/receiptInput.ts'
import { isReceiptExtraction, quickLogFormatForReferences } from '../supabase/functions/_shared/quickLog.ts'

test('accepts receipt image signatures and a receipt-only payment method field', () => {
  const base64 = readFileSync(new URL('../scripts/fixtures/openai-smoke-receipt.png', import.meta.url)).toString('base64')
  assert.ok(receiptImageUrl({ type: 'image/png', base64 })?.startsWith('data:image/png;base64,'))
  assert.equal(receiptImageUrl({ type: 'image/jpeg', base64 }), null)
  assert.equal(receiptImageUrl({ type: 'image/png', base64: 'data:image/png;base64,' + base64 }), null)
  assert.equal(receiptImageUrl({ type: 'text/html', base64 }), null)
  const schema = quickLogFormatForReferences([], [], [], true).schema
  assert.ok(schema.required.includes('paymentMethod'))
  assert.ok(!quickLogFormatForReferences([], [], []).schema.required.includes('paymentMethod'))
  assert.equal(isReceiptExtraction({ paymentMethod: 'cash' }), false)
})
