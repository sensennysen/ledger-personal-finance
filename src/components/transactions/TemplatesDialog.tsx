import { Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { EntryAmount } from '@/components/ui/entry-amount'
import { InlineLoadError } from '@/components/ui/error-state'
import type { useTransactionTemplates } from '@/hooks/useTransactionTemplates'

/** Saved entries to start a new one from (LED-367); each can be removed here, on any device. */
export function TemplatesDialog({ open, onOpenChange, templates, error, onRetry, onUse, onRemove }: {
  open: boolean
  onOpenChange: (open: boolean) => void
  templates: ReturnType<typeof useTransactionTemplates>['templates']
  error: string | null
  onRetry: () => void
  onUse: (id: string) => void
  onRemove: (id: string, name: string) => void
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[85dvh] max-w-md overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Templates</DialogTitle>
          <DialogDescription>Pick one to start an entry with its details filled in, dated today.</DialogDescription>
        </DialogHeader>
        {error && <InlineLoadError message={error} onRetry={onRetry} />}
        {templates.length === 0 && !error ? (
          <p className="py-6 text-center text-sm text-muted-foreground">No templates yet. Open an entry and choose Save as template.</p>
        ) : (
          <ul className="divide-y divide-border">
            {templates.map(({ id, name, values }) => (
              <li key={id} className="relative flex min-h-12 items-center gap-3">
                <button
                  type="button"
                  onClick={() => onUse(id)}
                  className="min-w-0 flex-1 truncate rounded-sm py-3 text-left hover:underline focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring"
                >
                  {name}
                </button>
                <EntryAmount type={values.type} amount={values.amount} currency={values.currency} />
                <Button variant="ghost" size="icon" className="max-md:size-11" aria-label={`Remove the ${name} template`} onClick={() => onRemove(id, name)}><Trash2 /></Button>
              </li>
            ))}
          </ul>
        )}
      </DialogContent>
    </Dialog>
  )
}
