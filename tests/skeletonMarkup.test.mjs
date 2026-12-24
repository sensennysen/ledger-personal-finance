import assert from 'node:assert/strict'
import { readdir, readFile } from 'node:fs/promises'
import test from 'node:test'

const src = new URL('../src/', import.meta.url)

// Skeleton is a <div>, which a <p> cannot hold: React reports it and the browser moves it out.
test('a loading bar inside a paragraph is SkeletonText, never the block Skeleton (LED-387)', async () => {
  const files = (await readdir(src, { recursive: true })).filter((file) => file.endsWith('.tsx'))
  assert.ok(files.length > 100)
  const found = []
  for (const file of files) {
    const source = await readFile(new URL(file.replaceAll('\\', '/'), src), 'utf8')
    if (/<p\b(?:(?!<\/p>)[\s\S])*?<Skeleton\s/.test(source)) found.push(file)
  }
  assert.deepEqual(found, [])
})
