import { Check, Plus, Upload } from 'lucide-react'
import { Link } from 'react-router-dom'
import { PageNote } from '@/components/layout/PageActions'
import { TransactionKindMenu } from '@/components/transactions/TransactionKindMenu'
import type { TransactionKind } from '@/components/transactions/transactionKinds'
import { Button } from '@/components/ui/button'
import { buttonVariants } from '@/components/ui/button-variants'
import { useFirstRunChecklist } from '@/hooks/useFirstRunChecklist'
import { useMonthCycle } from '@/hooks/useMonthCycle'
import { ordinal } from '@/lib/accountFormHints'
import { getStepStatus, type FirstRunStepStatus } from '@/lib/firstRunChecklist'
import { cn } from '@/lib/utils'

interface DashboardFirstRunChecklistProps {
  hasAccount: boolean
  onAddTransaction: (kind: TransactionKind) => void
  onQuickLog: () => void
  onCaptureReceipt: () => void
}

/** All of Home until the first entry (LED-374): three steps, with one lit at a time. */
export function DashboardFirstRunChecklist({ hasAccount, onAddTransaction, onQuickLog, onCaptureReceipt }: DashboardFirstRunChecklistProps) {
  const { dismiss } = useFirstRunChecklist()
  const { startDay } = useMonthCycle()
  const steps = getStepStatus({ hasAccount, hasTransaction: false })

  const action = (step: FirstRunStepStatus) => {
    if (step.id === 'cycle') return <Link to="/settings#month-cycle" className={cn(buttonVariants({ variant: 'outline' }))}>Change</Link>
    if (step.id === 'account') {
      return step.state === 'next' && <Link to="/accounts?add=1" className={buttonVariants()}><Plus />Add account</Link>
    }
    return (
      <>
        <Link to="/transactions?import=1" className={cn(buttonVariants({ variant: step.state === 'next' ? 'outline' : 'ghost' }))}><Upload />Import CSV</Link>
        {step.state === 'next' && (
          <TransactionKindMenu
            onSelect={onAddTransaction}
            onQuickLog={onQuickLog}
            onCaptureReceipt={onCaptureReceipt}
            trigger={<Button><Plus />Add entry</Button>}
          />
        )}
      </>
    )
  }

  return (
    <div className="page-shell space-y-4 py-2 md:pt-0 md:pb-8">
      <PageNote>Three steps. Home fills in after the first entry</PageNote>
      <p className="text-meta text-muted-foreground md:hidden">Three steps. Home fills in after the first entry</p>
      <ol className="max-w-190 divide-y divide-border overflow-hidden rounded-xl border border-border bg-card">
        {steps.map((step, index) => (
          <li
            key={step.id}
            aria-current={step.state === 'next' ? 'step' : undefined}
            className={cn('flex flex-wrap items-center gap-x-4 gap-y-3 px-4 py-5 md:px-6', step.state === 'next' && 'bg-accent')}
          >
            <span
              className={cn(
                'flex size-8 shrink-0 items-center justify-center rounded-full text-sm font-medium',
                step.state === 'done' ? 'bg-primary text-primary-foreground' : step.state === 'next' ? 'bg-card text-ink-2' : 'bg-muted text-ink-2',
              )}
            >
              {step.state === 'done' ? <><Check className="size-4" aria-hidden /><span className="sr-only">Done</span></> : index + 1}
            </span>
            <div className="min-w-0 flex-1 basis-48">
              <h2 className="text-title font-medium">
                {step.id === 'cycle' ? `Pay cycle starts on the ${ordinal(startDay)}` : step.title}
              </h2>
              <p className="text-meta text-ink-2">{step.description}</p>
            </div>
            <div className="flex flex-wrap items-center gap-2 max-sm:pl-12 empty:hidden">{action(step)}</div>
          </li>
        ))}
      </ol>
      <Button variant="ghost" onClick={dismiss}>Skip and look around</Button>
    </div>
  )
}
