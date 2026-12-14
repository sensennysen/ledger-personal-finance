import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { join, relative, sep } from 'node:path'
import { fileURLToPath } from 'node:url'

// The unslop pass (LED-334 to LED-343) settled radii, labels, type and motion.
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

test('weights stop at 600 (LED-339)', () => {
  assert.deepEqual(scan(/\bfont-(?:bold|extrabold|black)\b/), [])
})

test('radii are tokens, not pixel values (LED-334)', () => {
  assert.deepEqual(scan(/\brounded(?:-[trblse]{1,2})?-\[\d+px\]/), [])
})

test('transitions name what they move (LED-342)', () => {
  assert.deepEqual(scan(/\btransition-all\b|\bhover:scale-/), [])
})
