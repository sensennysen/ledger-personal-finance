import { CalendarDays } from 'lucide-react'
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { DASHBOARD_CHART_TOOLTIP_STYLE } from '@/components/dashboard/chartTooltipStyle'
import { Button } from '@/components/ui/button'
import { CardHeading } from '@/components/ui/card-heading'
import { DropdownMenu, DropdownMenuContent, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { LegendKey } from '@/components/ui/legend-key'
import { Skeleton } from '@/components/ui/skeleton'
import { UnratedCurrencyNotice } from '@/components/UnratedCurrencyNotice'
import { INCOME } from '@/constants/colors'
import { abbreviateTick, axisDateTick } from '@/lib/chartTicks'
import { LOOKBACK_OPTIONS, type Lookback } from '@/lib/reportLookback'
import { formatCurrency } from '@/lib/utils'

const AXIS = { fontSize: 12, fill: 'var(--muted-foreground)', fontFamily: "'DM Mono', monospace" }

/** Income beside expenses, with a period of its own that does not follow the cycle. */
export function IncomeExpenseCard({ data, note, lookback, onLookbackChange, loading, currency, excludedCurrencies, className = '' }: {
  data: { label: string; income: number; expenses: number }[]
  note: string
  lookback: Lookback
  onLookbackChange: (value: Lookback) => void
  loading: boolean
  currency: string
  excludedCurrencies: string[]
  className?: string
}) {
  return (
    <section className={`flex min-w-0 flex-col rounded-xl border border-border bg-card p-4 md:p-6 ${className}`}>
      <CardHeading title="Income and expenses" note={note}>
        <DropdownMenu>
          <DropdownMenuTrigger render={<Button variant="outline" size="sm" />}><CalendarDays />{LOOKBACK_OPTIONS.find((option) => option.value === lookback)?.label}</DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-40">
            <DropdownMenuRadioGroup value={lookback} onValueChange={(value) => onLookbackChange(value as Lookback)}>
              {LOOKBACK_OPTIONS.map((option) => <DropdownMenuRadioItem key={option.value} value={option.value}>{option.label}</DropdownMenuRadioItem>)}
            </DropdownMenuRadioGroup>
          </DropdownMenuContent>
        </DropdownMenu>
      </CardHeading>
      {!loading && <UnratedCurrencyNotice currencies={excludedCurrencies} subject="income and expenses" />}
      <div className="relative mt-4 min-h-64 flex-1">
        {loading ? <Skeleton className="absolute inset-0 rounded-md" aria-busy="true" /> : (
          // The chart fills an absolutely placed box: a percentage height has no parent to resolve against here (LED-168).
          <div className="absolute inset-0" role="img" aria-label={data.map((row) => `${row.label}: income ${formatCurrency(row.income, currency)}, expenses ${formatCurrency(row.expenses, currency)}`).join('. ')}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data} margin={{ top: 8, right: 0, left: -12, bottom: 0 }} barGap={4} barCategoryGap="24%">
                <CartesianGrid stroke="var(--border)" vertical={false} />
                <XAxis dataKey="label" tick={AXIS} tickLine={false} axisLine={false} tickFormatter={axisDateTick} />
                <YAxis tick={AXIS} tickLine={false} axisLine={false} tickCount={4} tickFormatter={(value) => abbreviateTick(value)} />
                <Tooltip contentStyle={DASHBOARD_CHART_TOOLTIP_STYLE} cursor={{ fill: 'var(--background)' }} formatter={(value) => formatCurrency(value as number, currency)} />
                <Bar dataKey="income" name="Income" fill={INCOME} radius={[4, 4, 0, 0]} maxBarSize={40} isAnimationActive={false} />
                <Bar dataKey="expenses" name="Expenses" fill="var(--quiet)" radius={[4, 4, 0, 0]} maxBarSize={40} isAnimationActive={false} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>
      <div className="mt-3 flex gap-4"><LegendKey color={INCOME} label="Income" /><LegendKey color="var(--quiet)" label="Expenses" /></div>
    </section>
  )
}
