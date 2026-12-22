import { Check, X } from 'lucide-react'
import type { Pd851Row } from '@/lib/thirteenthMonth'

const records = (count: number) => `${count} ${count === 1 ? 'record' : 'records'}`

function tally(row: Pd851Row): string {
  if (row.counts) return row.selected > 0 ? `, ${records(row.selected)} counted` : ''
  return row.leftOut > 0 ? `, ${row.leftOut} left out` : ''
}

// The PD 851 rules as a scannable list (design 15a), driven by the ticked records: a cross
// row with ticked records that look like it says so, in words.
export function Pd851Checklist({ rows }: { rows: Pd851Row[] }) {
  return (
    <section aria-labelledby="pd851-heading" className="rounded-xl border border-border bg-card p-4 md:p-6">
      <h2 id="pd851-heading" className="text-title font-medium">What counts under PD 851</h2>
      <ul className="mt-3 space-y-2">
        {rows.map((row) => (
          <li key={row.id} className="flex items-start gap-3">
            {row.counts ? (
              <Check className="mt-0.5 size-4 shrink-0 text-income" aria-hidden />
            ) : (
              <X className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden />
            )}
            <span className="min-w-0">
              <span className="sr-only">{row.counts ? 'Counts: ' : 'Does not count: '}</span>
              {row.label}{tally(row)}
              {!row.counts && row.selected > 0 && (
                <span className="block text-meta text-warning">
                  {`${row.selected} selected ${row.selected === 1 ? 'record looks' : 'records look'} like this. Untick ${row.selected === 1 ? 'it' : 'them'} to follow PD 851.`}
                </span>
              )}
            </span>
          </li>
        ))}
      </ul>
      <p className="mt-4 text-meta text-muted-foreground">An estimate from your own records, not payroll advice. It never changes your balances.</p>
    </section>
  )
}
