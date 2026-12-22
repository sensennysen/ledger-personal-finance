/**
 * The emoji Ledger seeds with a new account's categories, and the line icon each one is drawn as (LED-364).
 * Any other emoji is the user's own choice and is shown as it is.
 */
export const CATEGORY_GLYPHS = {
  '🍔': 'utensils',
  '🛒': 'cart',
  '🏠': 'house',
  '🚗': 'car',
  '💊': 'health',
  '🎮': 'gamepad',
  '👗': 'bag',
  '💡': 'plug',
  '🎓': 'education',
  '✈': 'plane',
  '💼': 'briefcase',
  '💻': 'laptop',
  '📈': 'trend',
  '🏢': 'building',
  '🎁': 'gift',
  '🎯': 'target',
  // The demo's emergency fund.
  '🛟': 'lifebuoy',
} as const

export type CategoryGlyph = (typeof CATEGORY_GLYPHS)[keyof typeof CATEGORY_GLYPHS]

export function categoryGlyph(icon: string | null | undefined): CategoryGlyph | null {
  if (!icon) return null
  // "✈️" is stored with a variation selector.
  const bare = icon.replace(/\uFE0F/g, '').trim()
  return (CATEGORY_GLYPHS as Record<string, CategoryGlyph>)[bare] ?? null
}
