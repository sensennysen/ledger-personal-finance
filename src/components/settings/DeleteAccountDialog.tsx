import { cloneElement, useState, type ReactElement } from 'react'
import { useAuth } from '@/contexts/AuthContext'
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { Button } from '@/components/ui/button'
import { FormError } from '@/components/ui/form-error'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { describeDataError, type FormErrorValue } from '@/lib/dataErrors'
import { AccountDeletionIncompleteError, ReceiptCleanupError } from '@/lib/receiptCleanup'

/** The button that deletes the account, and the confirmation that asks for the word DELETE first. */
export function DeleteAccountDialog({ trigger }: { trigger: ReactElement<{ onClick?: () => void }> }) {
  const { deleteAccount } = useAuth()
  const [open, setOpen] = useState(false)
  const [typed, setTyped] = useState('')
  const [deleting, setDeleting] = useState(false)
  const [error, setError] = useState<FormErrorValue>(null)

  const run = async () => {
    setDeleting(true)
    setError(null)
    try {
      await deleteAccount()
      // The account is gone. Normally the sign-out unmounts this page; if it failed the
      // user is still here, so free the dialog and let the sign-out banner show.
      setDeleting(false)
      setOpen(false)
    } catch (err) {
      setError(
        err instanceof ReceiptCleanupError || err instanceof AccountDeletionIncompleteError
          ? { message: err.message, detail: describeDataError(err.cause as Error, { action: 'delete', entity: 'account' })?.detail ?? null }
          : err instanceof Error
            ? describeDataError(err, { action: 'delete', entity: 'account' })
            : 'Couldn’t delete. Try again.',
      )
      setDeleting(false)
    }
  }

  return (
    <>
      {cloneElement(trigger, { onClick: () => { setTyped(''); setError(null); setOpen(true) } })}
      <AlertDialog open={open} onOpenChange={(next) => { if (!deleting) setOpen(next) }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete your account permanently?</AlertDialogTitle>
            <AlertDialogDescription>
              Every account, transaction, category and budget you created is deleted at once. This cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <div className="space-y-2">
            <Label htmlFor="delete-account-confirm">Type DELETE to confirm</Label>
            <Input id="delete-account-confirm" value={typed} onChange={(event) => setTyped(event.target.value)} disabled={deleting} autoComplete="off" />
            <FormError error={error} className="mt-0 px-0" />
          </div>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleting}>Cancel</AlertDialogCancel>
            <Button variant="destructive" disabled={typed !== 'DELETE' || deleting} onClick={() => void run()}>
              {deleting ? 'Deleting…' : 'Delete forever'}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}
