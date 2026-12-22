import type { ReactNode } from 'react'

export interface StatsBandItem {
  label: string
  value: ReactNode
  /** Small line under the value. */
  note?: ReactNode
}

/** The figures above a liability payment's amount (card, LED-24; loan, LED-106). */
export function StatsBand({ items }: { items: StatsBandItem[] }) {
  return (
    <dl className="grid grid-cols-3 gap-3 rounded-md bg-muted p-3 text-sm">
      {items.map((item) => (
        <div key={item.label} className="min-w-0">
          <dt className="text-xs text-muted-foreground">{item.label}</dt>
          <dd className="money mt-1 break-words">{item.value}</dd>
          {item.note && <dd className="mt-1 text-xs text-muted-foreground">{item.note}</dd>}
        </div>
      ))}
    </dl>
  )
}
