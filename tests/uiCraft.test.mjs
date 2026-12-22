import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { join, relative, sep } from 'node:path'
import { fileURLToPath } from 'node:url'

// The unslop passes (LED-334 to LED-348) settled radii, labels, type and motion.
// These scans keep the one-off values from coming back.
const root = fileURLToPath(new URL('../src/', import.meta.url))

function files(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((d) =>
    d.isDirectory() ? files(join(dir, d.name)) : /\.(tsx|ts)$/.test(d.name) ? [join(dir, d.name)] : [],
  )
}

function scan(re) {
  const hits = []
  for (const file of files(root)) {
    readFileSync(file, 'utf8').split('\n').forEach((line, i) => {
      if (re.test(line)) hits.push(`${relative(root, file).split(sep).join('/')}:${i + 1}: ${line.trim().slice(0, 120)}`)
    })
  }
  return hits
}

test('labels are sentence case: no uppercase with wide tracking (LED-338)', () => {
  assert.deepEqual(scan(/\buppercase\b.*\btracking-(?:wide|wider|widest|\[)|\btracking-(?:wide|wider|widest|\[0\.\d+em\]).*\buppercase\b/), [])
})

test('text sizes come from the scale, not hand-typed values (LED-339)', () => {
  assert.deepEqual(scan(/\btext-\[\d+(?:\.\d+)?(?:px|rem)\]/), [])
})

test('size classes are real numbers: size-3.5, never size-3.5.5, which sets no size', () => {
  assert.deepEqual(scan(/\b(?:size|[wh])-\d+\.\d+\.\d/), [])
})

test('weights stop at 600 (LED-339)', () => {
  assert.deepEqual(scan(/\bfont-(?:bold|extrabold|black)\b/), [])
})

test('radii are tokens, not pixel values (LED-334)', () => {
  assert.deepEqual(scan(/\brounded(?:-[trblse]{1,2})?-\[\d+px\]/), [])
})

test('transitions name what they move (LED-342)', () => {
  assert.deepEqual(scan(/\btransition-all\b|\bhover:scale-/), [])
})

test('one ellipsis character, never three dots in UI text (LED-347)', () => {
  assert.deepEqual(scan(/[A-Za-z]\.\.\.['"<`]/), [])
})

test('no italic for emphasis, no tight tracking below display sizes (LED-347)', () => {
  assert.deepEqual(scan(/\bitalic\b/), [])
  assert.deepEqual(scan(/\btext-(?:xs|sm|base|lg|xl|2xs|meta)\b[^"]*\btracking-(?:tight|tighter|\[-)/), [])
})

test('row delete buttons are muted until hover (LED-346)', () => {
  assert.deepEqual(scan(/text-destructive hover:text-destructive/), [])
})

test('errors speak in one voice: "Couldn\'t", and no generic fallback (LED-352)', () => {
  assert.deepEqual(scan(/['"`]Could not\b/), [])
  assert.deepEqual(scan(/['"`]Something went wrong\.['"`]/), [])
})

test('dialog titles are sentence case (LED-352)', () => {
  // Ledger and Quick Log are names, so they keep their capitals.
  const names = /\b(?:Exit Ledger|Quick Log)\b/
  assert.deepEqual(scan(/<(?:Alert)?DialogTitle[^>]*>[^<{]*\b[A-Z][a-z]+ [A-Z][a-z]+/).filter((hit) => !names.test(hit)), [])
  // A title picked in an expression, like {editing ? 'Edit …' : 'Add …'}, counts too (LED-363).
  assert.deepEqual(scan(/<(?:Alert)?DialogTitle[^>]*>\{.*['"`][^'"`]*\b[A-Z][a-z]+ [A-Z][a-z]+/).filter((hit) => !names.test(hit)), [])
})

test('a figure that is 20px on phones takes display tracking only from sm: up (LED-353)', () => {
  assert.deepEqual(scan(/text-xl sm:text-figure[^"']*(?<!sm:)\bmoney-display\b/), [])
})

test('keyframe overlays set no catch-all transition with their duration (LED-354)', () => {
  // A duration with no transition property applies to every property ("all").
  const hits = scan(/\bduration-\(/).filter((hit) => /animate-in/.test(hit) && !/\btransition(?:-|\b)/.test(hit))
  assert.deepEqual(hits, [])
})
