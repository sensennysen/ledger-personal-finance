import assert from 'node:assert/strict'
import test from 'node:test'
import { MINUS } from '../src/lib/netSign.ts'
import { pdfText } from '../src/lib/pdfText.ts'

test('a negative amount in the PDF uses the hyphen its font has (LED-386)', () => {
  const text = pdfText(`${MINUS}USD\u00a0226.53`)
  assert.equal(text, '-USD\u00a0226.53')
  // Helvetica's encoding stops at Latin-1 here; anything past it prints as other characters.
  assert.ok([...text].every((char) => char.codePointAt(0) <= 0xff))
})
