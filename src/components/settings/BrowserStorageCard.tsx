import { useState } from 'react'
import { AlertTriangle } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useAuth } from '@/contexts/AuthContext'
import { useNotify } from '@/contexts/notificationState'
import { SignOutConfirm } from '@/components/layout/SignOutConfirm'
import { SettingRow, SettingsSection } from '@/components/settings/SettingsSection'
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
import { notifySyncListeners, useNetworkStatus } from '@/hooks/useNetworkStatus'
import { useSignOut } from '@/hooks/useSignOut'
import { STORAGE_GROUPS, STORAGE_REST, keysInGroup, unsyncedWarning, waitingLabel, type StorageGroup, type StorageRow } from '@/lib/browserStorage'
import { clearOfflineQueue, listQueue } from '@/lib/offlineQueue'
import { clearPendingReceipts, PENDING_RECEIPT_PREFIX } from '@/lib/receiptStore'

function localStorageKeys(): string[] {
  const keys: string[] = []
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i)
    if (key) keys.push(key)
  }
  return keys
}

const asGroup = (row: StorageRow): StorageGroup => ({ id: row.id, what: row.what, why: row.why, rows: [row] })

/**
 * Settings → This device (LED-245): what the Cookies and storage notice lists, and a way to clear it
 * here. Three groups matter day to day; the rest open on request. The session is cleared by signing
 * out; changes and receipts waiting to sync say what would be lost before they go.
 */
export function BrowserStorageCard() {
  const { user } = useAuth()
  const signOut = useSignOut()
  const notify = useNotify()
  // Read for its updates: the queue below is a snapshot, and this changes whenever it does.
  useNetworkStatus()
  const [showRest, setShowRest] = useState(false)
  const [confirming, setConfirming] = useState<StorageGroup | null>(null)
  const [clearing, setClearing] = useState(false)

  const queue = listQueue()
  const withReceipt = queue.filter(
    (item) => typeof item.payload.receipt_url === 'string' && item.payload.receipt_url.startsWith(PENDING_RECEIPT_PREFIX),
  ).length
  const warning = confirming?.rows.map((row) => unsyncedWarning(row, queue.length, withReceipt)).find(Boolean) ?? null
  const reloads = confirming?.rows.some((row) => row.reload) ?? false

  const clear = async (group: StorageGroup) => {
    setClearing(true)
    try {
      for (const row of group.rows) {
        if (row.clear === 'queue') {
          await clearOfflineQueue()
          // Lists and balances still show the changes just dropped, so they read again.
          notifySyncListeners()
        }
        else if (row.clear === 'receipts') await clearPendingReceipts()
        else for (const key of keysInGroup(row, localStorageKeys(), user?.id ?? null)) localStorage.removeItem(key)
      }
    } catch (err) {
      setClearing(false)
      setConfirming(null)
      notify({
        severity: 'failure',
        title: `Couldn't clear ${group.what.toLowerCase()}`,
        body: err instanceof Error ? err.message : 'Try again.',
        action: { label: 'Retry', run: () => void clear(group) },
      })
      return
    }
    if (group.rows.some((row) => row.reload)) {
      // These are held in memory too; reload so the app reads the defaults back.
      window.location.reload()
      return
    }
    setClearing(false)
    setConfirming(null)
    notify({ severity: 'success', title: `${group.what} cleared on this device` })
  }

  const line = (group: StorageGroup) => {
    const kind = group.rows[0].clear
    return (
      <SettingRow key={group.id} title={group.what} note={kind === 'queue' ? waitingLabel(queue.length, withReceipt) : group.why}>
        {kind === 'signOut' ? (
          <Button variant="outline" size="sm" onClick={signOut.request}>Sign out</Button>
        ) : kind === 'none' ? (
          <p className="text-meta text-muted-foreground md:max-w-48 md:text-right">{group.rows[0].removed}</p>
        ) : (
          <Button variant="outline" size="sm" onClick={() => setConfirming(group)} aria-label={`Clear ${group.what.toLowerCase()} on this device`}>
            Clear
          </Button>
        )}
      </SettingRow>
    )
  }

  return (
    <SettingsSection
      id="browser-storage"
      note={<>What Ledger keeps in this browser. See <Link to="/cookies" className="font-medium text-primary hover:underline">Cookies and storage</Link></>}
    >
      <ul>
        {STORAGE_GROUPS.map(line)}
        {showRest ? STORAGE_REST.map((row) => line(asGroup(row))) : (
          <SettingRow title="Everything else" note="Sign-in session, app files and older copies of your settings">
            <Button variant="outline" size="sm" onClick={() => setShowRest(true)}>Show all</Button>
          </SettingRow>
        )}
      </ul>

      <AlertDialog open={confirming !== null} onOpenChange={(open) => { if (!open && !clearing) setConfirming(null) }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Clear {confirming?.what.toLowerCase()}?</AlertDialogTitle>
            <AlertDialogDescription className="space-y-2">
              <span className="block">
                Only this browser is affected.
                {reloads ? ' Ledger reloads to use the defaults.' : ''}
              </span>
              {warning && (
                <span className="flex items-start gap-2 font-medium text-foreground">
                  <AlertTriangle className="mt-0.5 size-4 shrink-0 text-warning" />
                  {warning}
                </span>
              )}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={clearing}>Cancel</AlertDialogCancel>
            <Button
              variant={warning ? 'destructive' : 'default'}
              disabled={clearing}
              onClick={() => confirming && void clear(confirming)}
            >
              {clearing ? 'Clearing…' : 'Clear'}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      <SignOutConfirm {...signOut.confirm} />
    </SettingsSection>
  )
}
