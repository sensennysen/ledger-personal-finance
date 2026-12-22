import { cn } from "@/lib/utils"

// Skeletons grey out text runs inside real layout (LED-94), so the default
// radius suits a line of text. A skeleton standing in for a block — a chart
// area, an icon tile, a dot — passes its own radius.
function Skeleton({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="skeleton"
      className={cn("animate-pulse motion-reduce:animate-none rounded-md bg-skeleton", className)}
      {...props}
    />
  )
}

// A grey run sitting inside a line of real text. The parent keeps its font size, so the
// line keeps its real height and nothing moves when the text arrives (LED-150).
// A span, not a div: several callers put this inside a <p> (LED-161).
function SkeletonText({ className, ...props }: React.ComponentProps<"span">) {
  return (
    <span
      data-slot="skeleton"
      className={cn("inline-block h-[0.75em] align-middle animate-pulse motion-reduce:animate-none rounded-md bg-skeleton", className)}
      {...props}
    />
  )
}

// A whole card of rows still loading: the card itself is drawn, only its text is grey.
function SkeletonCard({ rows = 4, className }: { rows?: number; className?: string }) {
  return (
    <div className={cn("rounded-xl border border-border bg-card p-4 md:p-6", className)} aria-hidden>
      <div className="text-title"><SkeletonText className="w-28" /></div>
      <div className="mt-3 divide-y divide-border">
        {Array.from({ length: rows }, (_, row) => (
          <div key={row} className="flex h-11 items-center justify-between gap-4 text-sm">
            <span><SkeletonText className={row % 2 ? "w-32" : "w-44"} /></span>
            <span><SkeletonText className="w-20" /></span>
          </div>
        ))}
      </div>
    </div>
  )
}

export { Skeleton, SkeletonCard, SkeletonText }
