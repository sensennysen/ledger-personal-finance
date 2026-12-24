import { test } from 'node:test'
import assert from 'node:assert/strict'
import { formatDateRange, formatEntryDate } from '../src/lib/entryDate.ts'
import { entryAmountClass, entrySign, trueMinus } from '../src/lib/entryAmount.ts'
import { CATEGORY_GLYPHS, categoryGlyph, glyphEmoji } from '../src/lib/categoryGlyph.ts'

const today = new Date(2026, 11, 22)

test('a date shows its year only when the date alone could be mistaken', () => {
  assert.equal(formatEntryDate('2026-12-22', { today }), 'Dec 22')
  assert.equal(formatEntryDate('2025-03-05', { today }), 'Mar 5, 2025')
  assert.equal(formatEntryDate('2027-01-01', { today }), 'Jan 1')
  assert.equal(formatEntryDate('2027-08-01', { today, format: 'DMY' }), '1 Aug 2027')
  assert.equal(formatEntryDate('2026-12-22', { today, format: 'YMD' }), '2026-12-22')
  assert.equal(formatEntryDate('not a date', { today }), 'not a date')
})

test('ranges name a month once and a year only when needed', () => {
  assert.equal(formatDateRange('2026-12-01', '2026-12-31', today), 'Dec 1 – 31')
  assert.equal(formatDateRange('2026-11-25', '2026-12-24', today), 'Nov 25 – Dec 24')
  assert.equal(formatDateRange('2026-12-25', '2027-01-24', today), 'Dec 25, 2026 – Jan 24, 2027')
  assert.equal(formatDateRange('2025-12-01', '2025-12-31', today), 'Dec 1 – 31, 2025')
  assert.equal(formatDateRange('2025-10-25', '2025-11-24', today), 'Oct 25 – Nov 24, 2025')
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
