import { CartesianGrid, LabelList, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { DASHBOARD_CHART_TOOLTIP_STYLE } from '@/components/dashboard/chartTooltipStyle'
import { CardHeading } from '@/components/ui/card-heading'
import { Skeleton, SkeletonText } from '@/components/ui/skeleton'
import { UnratedCurrencyNotice } from '@/components/UnratedCurrencyNotice'
import { useMediaQuery } from '@/hooks/useMediaQuery'
import { abbreviateTick, thinCategoryTicks } from '@/lib/chartTicks'
import { formatCurrency } from '@/lib/utils'

const AXIS = { fontSize: 12, fill: 'var(--muted-foreground)', fontFamily: "'DM Mono', monospace" }
/** Past this many points the figures would run into each other; the latest is then given above the chart. */
const LABELED_POINTS = 6

/** Analytics' one chart: net worth at the end of each month (LED-371). */
export function NetWorthCard({ data, note, loading, currency, excludedCurrencies }: {
  data: { label: string; netWorth: number }[]
  note: string
  loading: boolean
  currency: string
  excludedCurrencies: string[]
}) {
  const phone = useMediaQuery('(max-width: 767px)')
  const labeled = !phone && data.length <= LABELED_POINTS
  const last = data.at(-1)
  return (
    <section className="rounded-xl border border-border bg-card p-4 md:p-6">
      <CardHeading title="Net worth" note={note}>
        {!labeled && <p className="money money-display text-figure leading-9 font-medium">{loading ? <SkeletonText className="w-32" /> : last ? formatCurrency(last.netWorth, currency) : '–'}</p>}
      </CardHeading>
      {!loading && <UnratedCurrencyNotice currencies={excludedCurrencies} subject="changes" />}
      {loading ? <Skeleton className="mt-4 h-52 w-full rounded-md md:h-75" aria-busy="true" /> : (
        <div className="mt-4 h-52 md:h-75" role="img" aria-label={`Net worth by month. ${data.map((point) => `${point.label} ${formatCurrency(point.netWorth, currency)}`).join(', ')}`}>
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={data} margin={{ top: 24, right: labeled ? 104 : 8, left: phone ? -16 : -8, bottom: 0 }}>
              <CartesianGrid stroke="var(--border)" vertical={false} />
              <XAxis
                dataKey="label"
                tick={AXIS}
                tickLine={false}
                axisLine={false}
                padding={{ left: labeled ? 44 : 8, right: 8 }}
                // On phones every other month, counted back from the newest (LED-204).
                ticks={thinCategoryTicks(data.map((point) => point.label), phone && data.length > LABELED_POINTS)}
                interval={phone ? 0 : undefined}
              />
              <YAxis tick={AXIS} tickLine={false} axisLine={false} tickFormatter={(value) => abbreviateTick(value)} />
              <Tooltip contentStyle={DASHBOARD_CHART_TOOLTIP_STYLE} cursor={{ stroke: 'var(--input)', strokeWidth: 1 }} formatter={(value) => [formatCurrency(value as number, currency), 'Net worth']} />
              <Line type="linear" dataKey="netWorth" stroke="var(--primary)" strokeWidth={3} strokeLinejoin="round" isAnimationActive={false} dot={{ r: 3.5, fill: 'var(--primary)', stroke: 'var(--card)', strokeWidth: 2 }} activeDot={{ r: 5, fill: 'var(--primary)', stroke: 'var(--card)', strokeWidth: 2 }}>
                {labeled && (
                  <LabelList
                    dataKey="netWorth"
                    content={({ x, y, value, index }) => {
                      const end = index === data.length - 1
                      return (
                        <text x={Number(x) + (end ? 12 : 0)} y={Number(y) + (end ? 4 : -12)} textAnchor={end ? 'start' : 'middle'} fontSize={12} fill="var(--foreground)" fontFamily="'DM Mono', monospace">
                          {formatCurrency(Number(value), currency)}
                        </text>
                      )
                    }}
                  />
                )}
              </Line>
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}
    </section>
  )
}
