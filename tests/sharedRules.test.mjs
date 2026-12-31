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

test('every saved emoji is drawn as a line icon, never as the emoji', () => {
  assert.equal(categoryGlyph('🛒'), 'cart')
  assert.equal(categoryGlyph('✈️'), 'plane')
  // The ones that stood out in color beside the line icons (LED-391).
  for (const [emoji, glyph] of [['🏷️', 'tag'], ['🏎️', 'car'], ['🧧', 'loan'], ['👯', 'users'], ['👬', 'users'], ['😺', 'paw'], ['😸', 'paw']]) {
    assert.equal(categoryGlyph(emoji), glyph, emoji)
  }
  // Not listed: a related icon by its Unicode block, by the first of a joined emoji, or the tag.
  for (const [emoji, glyph] of [['🦄', 'paw'], ['🥐', 'utensils'], ['👨‍👩‍👧', 'users'], ['💪🏽', 'dumbbell'], ['🚙', 'car'], ['❤️‍🔥', 'heart'], ['♾️', 'tag'], ['abc', 'tag']]) {
    assert.equal(categoryGlyph(emoji), glyph, emoji)
  }
  for (const empty of ['', ' ', null, undefined]) assert.equal(categoryGlyph(empty), null)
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
