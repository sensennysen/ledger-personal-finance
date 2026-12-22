import { useMemo } from 'react'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Line,
  ReferenceDot,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import type { CycleSpending } from '@/lib/cycleSpending'
import type { DashboardCashFlowPoint, DashboardChartPeriod } from '@/hooks/useDashboardData'
import { abbreviateTick } from '@/lib/chartTicks'
import { formatCurrency, formatDate } from '@/lib/utils'
import { useMediaQuery } from '@/hooks/useMediaQuery'
import { DASHBOARD_CHART_TOOLTIP_STYLE } from '@/components/dashboard/chartTooltipStyle'
import { Skeleton, SkeletonText } from '@/components/ui/skeleton'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { UnratedCurrencyNotice } from '@/components/UnratedCurrencyNotice'

interface DashboardSpendingCardProps {
  period: DashboardChartPeriod
  onPeriodChange: (value: DashboardChartPeriod) => void
  spending: CycleSpending
  paydays: number[]
  cycles: DashboardCashFlowPoint[]
  /** "December" and "November": the two lines' names. */
  names: { current: string; previous: string }
  isCurrentMonth: boolean
  currency: string
  loading: boolean
  /** The read behind this card failed with nothing to show; never pass that off as empty. */
  unavailable?: boolean
  excludedCurrencies: string[]
  className?: string
  style?: React.CSSProperties
}

const AXIS = { fontSize: 12, fill: 'var(--muted-foreground)', fontFamily: "'DM Mono', monospace" }

function comparison(spending: CycleSpending, currency: string, isCurrentMonth: boolean, previousName: string): string {
  if (!spending.hasPrevious || !spending.previousDate) return `Nothing spent in ${previousName} to compare with`
  const diff = spending.total - spending.previousTotal
  const against = isCurrentMonth ? `by ${formatDate(spending.previousDate)}` : `in ${previousName}`
  if (Math.abs(diff) < 0.005) return `The same as ${against}`
  return `${formatCurrency(Math.abs(diff), currency)} ${diff > 0 ? 'more' : 'less'} than ${against}`
}

function LegendKey({ color, label }: { color: string; label: string }) {
  return (
    <span className="flex items-center gap-2 text-meta text-ink-2">
      <span aria-hidden className="h-0.75 w-4 rounded-full" style={{ background: color }} />
      {label}
    </span>
  )
}

// Home's lead (LED-365): is this cycle running ahead of the last one, and did payday come yet?
export function DashboardSpendingCard({
  period,
  onPeriodChange,
  spending,
  paydays,
  cycles,
  names,
  isCurrentMonth,
  currency,
  loading,
  unavailable = false,
  excludedCurrencies,
  className = '',
  style,
}: DashboardSpendingCardProps) {
  const phone = useMediaQuery('(max-width: 767px)')
  const cycle = period === 'cycle'
  const spentAcross = cycles.reduce((sum, row) => sum + row.expenses, 0)
  const closed = isCurrentMonth ? cycles.slice(0, -1) : cycles
  const average = closed.length > 0 ? closed.reduce((sum, row) => sum + row.expenses, 0) / closed.length : 0
  const dayLabel = useMemo(() => new Map(spending.points.map((point) => [point.day, point.date ?? point.previousDate])), [spending])
  const lastDay = spending.points.length
  const ticks = [1, 5, 10, 15, 20, 25, lastDay].filter((day, index, all) => day <= lastDay && all.indexOf(day) === index)
  const heading = cycle ? (isCurrentMonth ? 'Spent this cycle' : `Spent in ${names.current}`) : `Spent in ${cycles.length} cycles`
  const chartHeight = 'h-44 md:h-68'
  return (
    <section className={`min-w-0 rounded-xl border border-border bg-card p-4 md:p-6 ${className}`} style={style}>
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-3">
        <div className="min-w-0">
          <h2 className="text-meta font-normal text-muted-foreground">{heading}</h2>
          <p className="money money-display mt-1 text-display leading-11 font-medium">
            {loading ? <Skeleton className="my-1 h-9 w-48" /> : unavailable ? <span className="text-muted-foreground">—</span> : formatCurrency(cycle ? spending.total : spentAcross, currency)}
          </p>
          <p className="mt-1 text-meta text-ink-2">
            {loading ? <SkeletonText className="w-36" /> : unavailable ? "Couldn't load your transactions" : cycle
              ? comparison(spending, currency, isCurrentMonth, names.previous)
              : `${formatCurrency(average, currency)} in an average cycle`}
          </p>
        </div>
        <Tabs value={period} onValueChange={(value) => onPeriodChange(value as DashboardChartPeriod)} className="max-md:w-full">
          <TabsList aria-label="Spending period" className="max-md:w-full">
            <TabsTrigger value="cycle">{isCurrentMonth ? 'This cycle' : 'One cycle'}</TabsTrigger>
            <TabsTrigger value="quarterly">3 months</TabsTrigger>
            <TabsTrigger value="yearly">12 months</TabsTrigger>
          </TabsList>
        </Tabs>
      </div>
      {!loading && <UnratedCurrencyNotice currencies={excludedCurrencies} subject="spending" />}
      {loading ? (
        <Skeleton className={`mt-4 w-full rounded-md ${chartHeight}`} aria-busy="true" />
      ) : unavailable ? null : cycle ? (
        <>
          <div
            role="img"
            aria-label={`Spending day by day. ${names.current}: ${formatCurrency(spending.total, currency)}. ${comparison(spending, currency, isCurrentMonth, names.previous)}.`}
            className={`mt-3 ${chartHeight}`}
          >
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={spending.points} margin={{ top: 24, right: 8, left: phone ? -20 : -8, bottom: 0 }}>
                <CartesianGrid stroke="var(--border)" vertical={false} />
                <XAxis
                  dataKey="day"
                  type="number"
                  domain={[1, lastDay]}
                  ticks={ticks}
                  tick={AXIS}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(day: number) => String(Number(dayLabel.get(day)?.slice(8, 10) ?? day))}
                />
                <YAxis tick={AXIS} axisLine={false} tickLine={false} tickCount={4} tickFormatter={(value) => abbreviateTick(value)} />
                {paydays.map((day) => (
                  <ReferenceLine
                    key={day}
                    x={day}
                    stroke="var(--gold)"
                    strokeDasharray="3 3"
                    label={{ value: 'Payday', position: 'top', fontSize: 12, fill: 'var(--warning)', textAnchor: day > lastDay - 3 ? 'end' : day < 3 ? 'start' : 'middle' }}
                  />
                ))}
                <Tooltip
                  contentStyle={DASHBOARD_CHART_TOOLTIP_STYLE}
                  cursor={{ stroke: 'var(--input)', strokeWidth: 1 }}
                  labelFormatter={(day) => {
                    const date = dayLabel.get(Number(day))
                    return date ? formatDate(date) : ''
                  }}
                  formatter={(value) => formatCurrency(value as number, currency)}
                />
                <Line type="stepAfter" dataKey="previous" name={names.previous} stroke="var(--quiet)" strokeWidth={2} dot={false} activeDot={false} isAnimationActive={false} />
                <Line type="stepAfter" dataKey="current" name={names.current} stroke="var(--primary)" strokeWidth={3} strokeLinecap="round" dot={false} activeDot={{ r: 4 }} isAnimationActive={false} />
                {isCurrentMonth && spending.lastDay > 0 && (
                  <ReferenceDot x={spending.lastDay} y={spending.total} r={5} fill="var(--primary)" stroke="var(--card)" strokeWidth={2} />
                )}
              </ComposedChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-2 flex gap-4">
            <LegendKey color="var(--primary)" label={names.current} />
            {spending.hasPrevious && <LegendKey color="var(--quiet)" label={names.previous} />}
          </div>
        </>
      ) : (
        <div role="img" aria-label={`Spending in each cycle: ${cycles.map((row) => `${row.label} ${formatCurrency(row.expenses, currency)}`).join(', ')}`} className={`mt-3 ${chartHeight}`}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={cycles} margin={{ top: 8, right: 8, left: phone ? -20 : -8, bottom: 0 }}>
              <CartesianGrid stroke="var(--border)" vertical={false} />
              <XAxis dataKey="label" tick={AXIS} axisLine={false} tickLine={false} interval={phone && cycles.length > 6 ? 1 : 0} />
              <YAxis tick={AXIS} axisLine={false} tickLine={false} tickCount={4} tickFormatter={(value) => abbreviateTick(value)} />
              <Tooltip contentStyle={DASHBOARD_CHART_TOOLTIP_STYLE} cursor={{ fill: 'var(--background)' }} formatter={(value) => formatCurrency(value as number, currency)} />
              <Bar dataKey="expenses" name="Spent" radius={[4, 4, 0, 0]} maxBarSize={72} isAnimationActive={false}>
                {cycles.map((row, index) => (
                  <Cell key={row.label} fill={index === cycles.length - 1 ? 'var(--primary)' : 'var(--quiet)'} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </section>
  )
}
