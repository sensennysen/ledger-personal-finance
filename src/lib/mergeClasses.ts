import { extendTailwindMerge } from 'tailwind-merge'

/**
 * Tailwind class merging that knows Ledger's own font sizes (`--text-*` in index.css). Unlisted, a size such
 * as `text-meta` reads as a text color, and merging drops the real color: small buttons lost their label color.
 */
export const mergeClasses = extendTailwindMerge({
  extend: { theme: { text: ['2xs', 'meta', 'title', 'figure', 'figure-lg', 'display'] } },
})
