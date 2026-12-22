import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { useNotify } from '@/contexts/notificationState'
import type { MutationResult } from '@/lib/dataErrors'

/** Asks before a budget or a goal is deleted; opened from its row menu. */
export function ConfirmDelete({
  kind,
  target,
  onClose,
  onDelete,
}: {
  kind: 'budget' | 'goal'
  target: { id: string; name: string } | null
  onClose: () => void
  onDelete: (id: string) => Promise<MutationResult>
}) {
  const notify = useNotify()
  return (
    <AlertDialog open={target !== null} onOpenChange={(open) => { if (!open) onClose() }}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Delete {kind}?</AlertDialogTitle>
          <AlertDialogDescription>
            This permanently deletes "{target?.name}". Your transactions stay.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction
            onClick={async () => {
              if (!target) return
              onClose()
              const { error } = await onDelete(target.id)
              if (error) notify({ severity: 'failure', title: `Couldn't delete the ${kind}`, body: error })
            }}
          >
            Delete
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
