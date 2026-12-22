import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { mergeClasses } from '../src/lib/mergeClasses.ts'

const css = readFileSync(new URL('../src/index.css', import.meta.url), 'utf8')
const sizes = [...css.matchAll(/^\s*--text-([a-z0-9-]+?):/gm)].map((match) => match[1]).filter((name) => !name.includes('--'))

test('every font size token merges as a size, never as a color', () => {
  assert.ok(sizes.includes('meta') && sizes.includes('figure-lg'), `found ${sizes}`)
  for (const size of sizes) {
    assert.equal(mergeClasses(`text-primary-foreground text-${size}`), `text-primary-foreground text-${size}`)
    assert.equal(mergeClasses(`text-${size} text-muted-foreground`), `text-${size} text-muted-foreground`)
    assert.equal(mergeClasses(`text-sm text-${size}`), `text-${size}`)
  }
})
