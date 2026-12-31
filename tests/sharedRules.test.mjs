import { test } from 'node:test'
import assert from 'node:assert/strict'
import { formatEntryDate } from '../src/lib/entryDate.ts'
import { entryAmountClass, entrySign, trueMinus } from '../src/lib/entryAmount.ts'
import { CATEGORY_GLYPHS, categoryGlyph, glyphEmoji } from '../src/lib/categoryGlyph.ts'

test('text that is not a date shows as it is', () => {
  assert.equal(formatEntryDate('not a date'), 'not a date')
})

test('money in is green with a plus, money out is ink with a true minus, transfers carry no sign', () => {
  assert.deepEqual(['income', 'expense', 'transfer'].map(entrySign), ['+', '\u2212', ''])
  assert.equal(entryAmountClass('income'), 'text-income')
  assert.equal(entryAmountClass('expense'), 'text-foreground')
  assert.equal(entryAmountClass('transfer'), 'text-muted-foreground')
})

test('a formatted negative carries U+2212, whatever symbol follows it', () => {
  assert.equal(trueMinus('-$18.90'), '\u2212$18.90')
  assert.equal(trueMinus('-₱1,200.00'), '\u2212₱1,200.00')
  assert.equal(trueMinus('-18,90 €'), '\u221218,90 €')
  assert.equal(trueMinus('-CHF 5.00'), '\u2212CHF 5.00')
  assert.equal(trueMinus('$18.90'), '$18.90')
})

test('each icon saves an emoji that reads back as itself, and no emoji belongs to two icons', () => {
  const seen = new Set()
  for (const { id, emoji } of CATEGORY_GLYPHS) {
    assert.equal(categoryGlyph(glyphEmoji(id)), id)
    for (const one of emoji.split(' ')) {
      assert.ok(!seen.has(one), `${one} is listed twice`)
      assert.equal(categoryGlyph(one), id, one)
      seen.add(one)
    }
  }
})
