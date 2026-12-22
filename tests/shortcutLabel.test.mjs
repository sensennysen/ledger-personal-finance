import { test } from 'node:test'
import assert from 'node:assert/strict'
import { shortcutLabel } from '../src/lib/shortcutLabel.ts'

test('Apple devices show ⌘', () => {
  for (const platform of ['MacIntel', 'iPad', 'iPhone']) assert.equal(shortcutLabel('K', platform), '⌘K')
})

test('Windows, Linux and an unknown platform show Ctrl', () => {
  for (const platform of ['Win32', 'Linux x86_64', '']) assert.equal(shortcutLabel('K', platform), 'Ctrl+K')
  assert.equal(shortcutLabel('↵', 'Win32'), 'Ctrl+↵')
})
