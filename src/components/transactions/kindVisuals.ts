import {
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  CircleDollarSign,
  CreditCard,
  type LucideIcon,
} from 'lucide-react'
import type { TransactionKind } from '@/components/transactions/transactionKinds'

// Neutral tiles for every kind (LED-364): the icon tells them apart, not a color. Shared by the kind menu and the
// dialog header so a kind looks the same in both (LED-111).
export const KIND_VISUALS: Record<TransactionKind, { icon: LucideIcon; tile: string; color: string }> = {
  expense: { icon: ArrowUpRight, tile: 'bg-muted', color: 'text-ink-2' },
  income: { icon: ArrowDownLeft, tile: 'bg-muted', color: 'text-ink-2' },
  transfer: { icon: ArrowLeftRight, tile: 'bg-muted', color: 'text-ink-2' },
  'loan-repayment': { icon: CircleDollarSign, tile: 'bg-muted', color: 'text-ink-2' },
  'card-payment': { icon: CreditCard, tile: 'bg-muted', color: 'text-ink-2' },
}
