import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { DASHBOARD_CHART_TOOLTIP_STYLE } from '@/components/dashboard/chartTooltipStyle'
import { abbreviateTick } from '@/lib/chartTicks'
import { describePayments, fillMonths, formatMonthYear, type LoanMonthTotal } from '@/lib/loanOverview'
import { withCurrencySymbol } from '@/lib/money'
import { formatCurrency, getCurrencySymbol } from '@/lib/utils'

const TICK = { fontSize: 11, fill: 'var(--muted-foreground)', fontFamily: "'DM Mono', monospace" }

/** "Jan", with the year under it on the first bar and each January, or on every label when a long loan skips some. */
function MonthTick({ x = 0, y = 0, payload, first, long }: { x?: number; y?: number; payload?: { value: string }; first: string; long: boolean }) {
  if (!payload) return null
  const month = payload.value
  const [name, year] = formatMonthYear(month).split(' ')
  return (
    <text x={x} y={y} textAnchor="middle" {...TICK}>
      <tspan x={x} dy="0.9em">{name}</tspan>
      {(long || month === first || month.endsWith('-01')) && <tspan x={x} dy="1.3em">{year}</tspan>}
    </text>
  )
}

/** What is left to pay each month, to the last installment (LED-358). `compact` drops the axes on a phone. */
function LoanPaymentsChart({ months, currency, compact = false }: {
  /** At least two months, earliest first. */
  months: LoanMonthTotal[]
  currency: string
  compact?: boolean
}) {
  const data = fillMonths(months)
  const first = data[0].month
  const caption = describePayments(months, (amount) => formatCurrency(amount, currency))
  const long = data.length > 18

  const chart = (
    <div className={compact ? 'h-16' : 'h-44'} aria-hidden>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={compact ? { top: 0, right: 0, left: 0, bottom: 0 } : { top: 4, right: 4, left: -8, bottom: 0 }} barCategoryGap={compact ? '12%' : '18%'}>
          {!compact && <CartesianGrid stroke="var(--border)" vertical={false} />}
          <XAxis
            dataKey="month"
            hide={compact}
            height={36}
            axisLine={false}
            tickLine={false}
            interval={long ? 'preserveStartEnd' : 0}
            minTickGap={24}
            tick={<MonthTick first={first} long={long} />}
          />
          {!compact && (
            <YAxis tick={TICK} axisLine={false} tickLine={false} tickFormatter={(value) => withCurrencySymbol(abbreviateTick(value), currency, getCurrencySymbol(currency))} />
          )}
          <Tooltip
            labelFormatter={(month) => formatMonthYear(String(month))}
            formatter={(value) => [formatCurrency(value as number, currency), 'To pay']}
            contentStyle={DASHBOARD_CHART_TOOLTIP_STYLE}
            itemStyle={{ color: 'var(--foreground)' }}
            cursor={{ fill: 'var(--muted)' }}
          />
          <Bar dataKey="total" radius={[4, 4, 0, 0]} maxBarSize={56} isAnimationActive={false}>
            {data.map((point) => (
              <Cell key={point.month} fill={point.month === first ? 'var(--primary)' : 'var(--input)'} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
  const list = (
    <ul className="sr-only" aria-label="Payments by month">
      {months.map(({ month, total }) => <li key={month}>{formatMonthYear(month)}: {formatCurrency(total, currency)}</li>)}
    </ul>
  )

  if (compact) {
    return (
      <div className="space-y-2">
        {chart}
        <p className="text-xs text-muted-foreground">{caption}</p>
        {list}
      </div>
    )
  }
  return (
    <section className="flex min-w-0 flex-col gap-3" aria-labelledby="loan-months-title">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <h2 id="loan-months-title" className="text-title font-medium">What you pay each month</h2>
        <p className="text-meta text-ink-2">{caption}</p>
      </div>
      <div className="mt-auto">{chart}</div>
      {list}
    </section>
  )
}

export default LoanPaymentsChart
