import { test } from 'node:test'
import assert from 'node:assert/strict'
import { amountInputText } from '../src/lib/entryAmount.ts'

test('a saved amount fills the field as money', () => {
  assert.equal(amountInputText(12.5), '12.50')
  assert.equal(amountInputText(985.92), '985.92')
  assert.equal(amountInputText(400), '400')
})

test('typed text is left alone, and a new entry starts empty', () => {
  assert.equal(amountInputText('12.5'), '12.5')
  assert.equal(amountInputText(0), '')
  assert.equal(amountInputText(null), '')
})
