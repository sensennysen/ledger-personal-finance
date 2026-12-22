import { cn } from '@/lib/utils'

/** A key to press, drawn small and quiet. */
export function Keycap({ className, ...props }: React.ComponentProps<'kbd'>) {
  return (
    <kbd
      className={cn('money inline-flex h-5 min-w-5 shrink-0 items-center justify-center rounded-xs border border-border bg-background px-1.5 text-xs leading-none text-ink-2', className)}
      {...props}
    />
  )
}
