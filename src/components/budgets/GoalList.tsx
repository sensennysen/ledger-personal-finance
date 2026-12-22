import { Check, MoreHorizontal, Pencil, Plus, ReceiptText, RotateCcw, Target, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { CategoryIcon, IconTile } from '@/components/ui/category-icon'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { Meter } from '@/components/ui/meter'
import type { GoalWithContributions } from '@/hooks/useSavingsGoals'
import { goalPace, goalStatus } from '@/lib/goalPace'
import { formatCurrency } from '@/lib/utils'

const formatTargetMonth = (deadline: string) =>
  new Date(deadline + 'T00:00:00').toLocaleDateString('en-US', { month: 'short', year: 'numeric' })

/** Where the goal stands and what it needs, in one line (LED-235, LED-369). */
function GoalLine({ goal }: { goal: GoalWithContributions }) {
  const { status, pct, perMonth } = goalPace({ target: goal.target_amount, saved: goal.current_amount, deadline: goal.deadline })
  if (goal.is_completed) return <>Completed</>
  if (status === 'done') return <>Target reached</>
  const saved = `${Math.round(pct)}% saved`
  if (status === 'no-date') return <>{saved}, no target date</>
  if (status === 'overdue') return <>{saved}. <span className="text-warning">The target date has passed</span></>
  const track = goalStatus({ target: goal.target_amount, saved: goal.current_amount, createdAt: goal.created_at, deadline: goal.deadline, isCompleted: false })
  return (
    <>
      {saved}
      {track?.kind === 'behind' && <>, <span className="text-warning"><span className="money">{formatCurrency(track.by, goal.currency)}</span> behind a steady pace</span></>}
      . Set aside <span className="money">{formatCurrency(perMonth ?? 0, goal.currency)}</span> a month to finish on time
    </>
  )
}

/** Every goal in one list, finished ones last. */
export function GoalList({
  goals,
  onContribute,
  onEdit,
  onLinked,
  onToggleComplete,
  onDelete,
}: {
  goals: GoalWithContributions[]
  onContribute: (goal: GoalWithContributions) => void
  onEdit: (goal: GoalWithContributions) => void
  onLinked: (goal: GoalWithContributions) => void
  onToggleComplete: (goal: GoalWithContributions) => void
  onDelete: (goal: GoalWithContributions) => void
}) {
  const ordered = [...goals.filter((goal) => !goal.is_completed), ...goals.filter((goal) => goal.is_completed)]
  return (
    <ul aria-label="Savings goals" className="overflow-hidden rounded-xl border border-border bg-card">
      {ordered.map((goal) => {
        const { pct, remaining } = goalPace({ target: goal.target_amount, saved: goal.current_amount, deadline: goal.deadline })
        const linked = goal.linkedTransactions?.length ?? 0
        return (
          <li key={goal.id} className="grid gap-4 border-t border-border p-4 first:border-t-0 md:grid-cols-[minmax(0,1.7fr)_minmax(0,3fr)_auto] md:items-center md:gap-6 md:p-6">
            <div className="flex min-w-0 items-center gap-3">
              <IconTile className="size-10 [&_svg]:size-4.5"><CategoryIcon icon={goal.icon} fallback={<Target className="size-4" />} /></IconTile>
              <div className="min-w-0">
                <h2 className="truncate text-title font-medium">{goal.name}</h2>
                {(goal.deadline || goal.notes) && (
                  <p className="line-clamp-2 text-meta text-muted-foreground">{[goal.deadline && `By ${formatTargetMonth(goal.deadline)}`, goal.notes].filter(Boolean).join(', ')}</p>
                )}
              </div>
            </div>
            <div className="min-w-0">
              <div className="mb-2 flex flex-wrap justify-between gap-x-3 text-ink-2">
                <span><span className="money font-medium text-foreground">{formatCurrency(goal.current_amount, goal.currency)}</span> of <span className="money">{formatCurrency(goal.target_amount, goal.currency)}</span></span>
                {remaining > 0 && <span><span className="money">{formatCurrency(remaining, goal.currency)}</span> to go</span>}
              </div>
              <Meter className="h-2" value={pct} label={`${goal.name}: ${Math.round(pct)}% saved`} />
              <p className="mt-2 text-meta text-ink-2"><GoalLine goal={goal} /></p>
            </div>
            <div className="flex items-center gap-2 md:w-41 md:justify-end">
              {!goal.is_completed && <Button variant="outline" onClick={() => onContribute(goal)}><Plus />Add money</Button>}
              <DropdownMenu>
                <DropdownMenuTrigger render={<Button variant="ghost" size="icon" aria-label={`More for ${goal.name}`} />}><MoreHorizontal /></DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-60">
                  <DropdownMenuItem onClick={() => onEdit(goal)}><Pencil />Edit goal</DropdownMenuItem>
                  {linked > 0 && <DropdownMenuItem onClick={() => onLinked(goal)}><ReceiptText />Linked transactions ({linked})</DropdownMenuItem>}
                  <DropdownMenuItem onClick={() => onToggleComplete(goal)}>
                    {goal.is_completed ? <><RotateCcw />Mark active</> : <><Check />Mark complete</>}
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem variant="destructive" onClick={() => onDelete(goal)}><Trash2 />Delete</DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </li>
        )
      })}
    </ul>
  )
}
