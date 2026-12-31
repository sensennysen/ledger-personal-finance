import { test } from 'node:test'
import assert from 'node:assert/strict'
import { CATEGORY_TYPE_LABELS, categoryTypesFor } from '../src/lib/categorySchema.ts'

test('every type a category can have is named', () => {
  for (const type of categoryTypesFor()) assert.ok(CATEGORY_TYPE_LABELS[type])
})
