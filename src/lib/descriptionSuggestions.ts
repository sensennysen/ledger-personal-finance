// What the description field suggests while the user types: what earlier entries were called.

/** Each description once, in the order given. Upper and lower case make no difference. */
export function distinctDescriptions(descriptions: readonly (string | null)[]): string[] {
  const seen = new Set<string>()
  const distinct: string[] = []
  for (const description of descriptions) {
    const text = description?.trim()
    if (text && !seen.has(text.toLowerCase())) {
      seen.add(text.toLowerCase())
      distinct.push(text)
    }
  }
  return distinct
}

/** The first eight that have what is typed in them. One that is typed out already is no suggestion. */
export function matchingDescriptions(descriptions: readonly string[], typed: string): string[] {
  if (typed.length === 0) return []
  const wanted = typed.toLowerCase()
  return descriptions
    .filter((description) => {
      const text = description.toLowerCase()
      return text.includes(wanted) && text !== wanted
    })
    .slice(0, 8)
}
