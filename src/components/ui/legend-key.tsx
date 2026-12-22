/** One series' name under a chart. */
export function LegendKey({ color, label }: { color: string; label: string }) {
  return (
    <span className="flex items-center gap-2 text-meta text-ink-2">
      <span aria-hidden className="h-0.75 w-4 rounded-full" style={{ background: color }} />
      {label}
    </span>
  )
}
