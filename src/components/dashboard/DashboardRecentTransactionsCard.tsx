import { ArrowLeftRight } from 'lucide-react'
import { useEntryDetail } from '@/contexts/EntryContext'
import { useMediaQuery } from '@/hooks/useMediaQuery'
import type { Transaction } from '@/types'
import { CardLink, DashboardCardHeader } from '@/components/dashboard/DashboardCardHeader'
import { EmptyState } from '@/components/ui/empty-state'
import { EntryTable, EntryTableSkeleton } from '@/components/transactions/EntryTable'

interface DashboardRecentTransactionsCardProps {
  recentTransactions: Transaction[]
  isCurrentMonth: boolean
  monthLabel: string
  loading: boolean
  /** The read behind this card failed with nothing to show; never pass that off as empty. */
  unavailable?: boolean
  className?: string
  style?: React.CSSProperties
}

const PHONE_ROWS = 5

export function DashboardRecentTransactionsCard({
  recentTransactions,
  isCurrentMonth,
  monthLabel,
  loading,
  unavailable = false,
  className = '',
  style,
}: DashboardRecentTransactionsCardProps) {
  const openDetail = useEntryDetail()
  const phone = useMediaQuery('(max-width: 767px)')
  return (
    <section className={`min-w-0 overflow-hidden rounded-xl border border-border bg-card pt-4 md:pt-6 ${className}`} style={style}>
      <div className="px-4 md:px-6">
        <DashboardCardHeader
          title="Recent transactions"
          subtitle={isCurrentMonth ? undefined : monthLabel}
          action={<CardLink to="/transactions">All activity</CardLink>}
        />
      </div>
      {loading ? (
        <EntryTableSkeleton />
      ) : unavailable ? (
        <p className="py-12 text-center text-sm text-muted-foreground">Couldn't load your transactions</p>
      ) : recentTransactions.length === 0 ? (
        <EmptyState icon={ArrowLeftRight} title={isCurrentMonth ? 'No transactions yet' : `No transactions in ${monthLabel}`} bare />
      ) : (
        <EntryTable label="Recent transactions" entries={phone ? recentTransactions.slice(0, PHONE_ROWS) : recentTransactions} onOpen={openDetail ?? undefined} />
      )}
    </section>
  )
}
