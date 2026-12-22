import type { ReactNode } from 'react'
import { SkeletonText } from '@/components/ui/skeleton'
import { cn } from '@/lib/utils'

export interface ReportFigure {
  label: string
  value: string
  note?: string | null
  /** Words, not money: "None". */
  plain?: boolean
  className?: string
  loading?: boolean
}

/** Net first, then the two figures it comes from and what went over budget (LED-371). */
export function ReportSummaryCard({ net, figures, notice }: { net: ReportFigure; figures: ReportFigure[]; notice?: ReactNode }) {
  return (
    <section aria-label="Summary" className="rounded-xl border border-border bg-card p-4 md:p-6">
      <div className="flex flex-col gap-x-6 gap-y-4 lg:flex-row lg:items-start">
        <div className="min-w-0 lg:flex-2">
          <p className="text-meta text-muted-foreground">{net.label}</p>
          <p className="mt-1 text-display leading-11 font-medium">
            {net.loading ? <SkeletonText className="w-48" /> : <span className="money money-display total-rule inline-block">{net.value}</span>}
          </p>
          {!net.loading && net.note && <p className="mt-2 text-meta text-ink-2">{net.note}</p>}
        </div>
        <dl className="min-w-0 max-md:divide-y max-md:divide-border md:flex md:gap-6 lg:flex-3">
          {figures.map((figure) => (
            <div key={figure.label} className="max-md:grid max-md:min-h-11 max-md:grid-cols-[1fr_auto] max-md:items-center max-md:py-2 md:min-w-0 md:flex-1">
              <dt className="text-muted-foreground md:text-meta max-md:text-ink-2">{figure.label}</dt>
              <dd className={cn('md:mt-1 md:text-figure md:leading-9 md:font-medium', !figure.plain && 'money md:money-display', figure.className)}>
                {figure.loading ? <SkeletonText className="w-28" /> : figure.value}
              </dd>
              {!figure.loading && figure.note && <dd className="text-meta text-muted-foreground max-md:col-span-2 md:text-ink-2">{figure.note}</dd>}
            </div>
          ))}
        </dl>
      </div>
      {notice}
    </section>
  )
}
