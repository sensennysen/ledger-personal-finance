import { Meter } from '@/components/ui/meter'

// What Home looks like, drawn from the demo account's figures. Plain SVG: the sign-in page should not
// download the chart library.
type Step = [day: number, total: number]
const DECEMBER: Step[] = [[1, 1650], [3, 1824.95], [4, 1830.7], [5, 1923.1], [8, 1988.1], [10, 2084.45], [11, 2138.7], [12, 2154.19], [13, 2218.99], [15, 2674.99], [17, 2913.74], [18, 2924.73], [20, 2953.13], [22, 2972.03]]
const NOVEMBER: Step[] = [[1, 1650], [3, 1824.95], [4, 1830.7], [5, 1929.1], [6, 2018.1], [8, 2083.1], [10, 2179.45], [11, 2233.7], [12, 2249.19], [13, 2313.99], [15, 2769.99], [17, 3043.74], [18, 3054.73], [20, 3083.13], [22, 3102.03], [24, 3285.18], [25, 3333.18], [31, 3333.18]]

const WIDTH = 560
const HEIGHT = 240
const LEFT = 40
const RIGHT = 16
const TOP = 26
const BOTTOM = 24
const x = (day: number) => LEFT + ((day - 1) / 30) * (WIDTH - LEFT - RIGHT)
const y = (total: number) => TOP + (1 - total / 3600) * (HEIGHT - TOP - BOTTOM)

function path(steps: Step[], lastDay: number): string {
  let total = 0
  const moves = steps.map(([day, next]) => {
    const move = `H${x(day).toFixed(1)}V${y(next).toFixed(1)}`
    total = next
    return move
  })
  return `M${x(1)} ${y(0)}${moves.join('')}H${x(lastDay).toFixed(1)}V${y(total).toFixed(1)}`
}

function PreviewChart() {
  return (
    <svg
      viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
      role="img"
      aria-label="Spending day by day, this cycle against the last"
      className="mt-3 block h-auto w-full text-xs"
    >
      {[0, 1, 2, 3].map((thousands) => (
        <g key={thousands}>
          <line x1={LEFT} x2={WIDTH - RIGHT} y1={y(thousands * 1000)} y2={y(thousands * 1000)} stroke="var(--border)" />
          <text x={LEFT - 8} y={y(thousands * 1000) + 4} textAnchor="end" fill="var(--muted-foreground)" className="money">
            {thousands ? `${thousands}k` : 0}
          </text>
        </g>
      ))}
      {[15, 30].map((day) => (
        <g key={day}>
          <line x1={x(day)} x2={x(day)} y1={TOP - 6} y2={y(0)} stroke="var(--gold)" strokeDasharray="3 3" />
          <text x={x(day)} y={14} textAnchor={day === 30 ? 'end' : 'middle'} fill="var(--warning)">Payday</text>
        </g>
      ))}
      <path d={path(NOVEMBER, 31)} fill="none" stroke="var(--quiet)" strokeWidth={2} strokeLinejoin="round" />
      <path d={path(DECEMBER, 22)} fill="none" stroke="var(--primary)" strokeWidth={3} strokeLinejoin="round" strokeLinecap="round" />
      <circle cx={x(22)} cy={y(DECEMBER[DECEMBER.length - 1][1])} r={5} fill="var(--primary)" stroke="var(--card)" strokeWidth={2} />
      {[1, 5, 10, 15, 20, 25, 31].map((day) => (
        <text key={day} x={x(day)} y={HEIGHT - 4} textAnchor={day === 1 ? 'start' : day === 31 ? 'end' : 'middle'} fill="var(--muted-foreground)" className="money">
          {day}
        </text>
      ))}
    </svg>
  )
}

const card = 'min-w-0 rounded-xl border border-border bg-card p-4 sm:p-6'

export function LoginPreview() {
  return (
    <div className="w-full max-w-154 space-y-4">
      <div className={card}>
        <p className="text-meta text-muted-foreground">Spent this cycle</p>
        <p className="money money-display mt-1 text-display leading-11 font-medium">$2,972.03</p>
        <p className="mt-1 text-meta text-ink-2"><span className="money">$130.00</span> less than by Nov 22</p>
        <PreviewChart />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className={card}>
          <p className="text-meta text-muted-foreground">Net worth</p>
          <p className="money money-display mt-1 text-figure leading-9 font-medium"><span className="total-rule">$17,848.48</span></p>
        </div>
        <div className={card}>
          <p className="text-meta text-muted-foreground">Left to spend</p>
          <p className="money money-display mt-1 text-figure leading-9 font-medium">$674.93</p>
          <Meter value={62} mark={71} label="62% of the budgets spent, 71% of the cycle gone" className="mt-3" />
        </div>
      </div>
    </div>
  )
}
