import { Link } from 'react-router-dom'
import { LegalPage } from '@/components/legal/LegalPage'
import { STORAGE_ROWS } from '@/lib/browserStorage'

// Wording approved by the product owner before commit (LED-189, OD-9; rule OD-5). The rows live in
// src/lib/browserStorage.ts, which Settings also reads to clear them (LED-245). The link to Settings in
// "Removing them" was approved on 2026-10-04.
// The owner approved the lines on the Android app (LED-437) on 2027-01-01.
const LAST_UPDATED = 'January 1, 2027'

/** What the Android app keeps on the phone. Its code is in another repository, so nothing checks these against it. */
const PHONE_ROWS = [
  {
    what: 'A copy of your records',
    why: 'Your accounts, transactions, budgets, settings and the rest, so the app opens at once and works offline. Receipt photos are not in it',
    removed: 'When you sign out.',
  },
  {
    what: 'Your sign-in session',
    why: 'Keeps you signed in, encrypted with a key that the phone holds',
    removed: 'When you sign out.',
  },
  {
    what: 'Changes waiting to sync',
    why: 'What you entered or set offline, until the server has it',
    removed: 'Once they are sent, or when you discard them or clear the phone. Signing out alone leaves them for when you sign in again.',
  },
  {
    what: 'Receipt photos you add',
    why: 'Kept until they are uploaded. A photo shared from another app is first copied as it is, until you use it',
    removed: 'When the app starts a day or more after they are no longer needed, or when you clear the phone. An unused shared photo goes the next time you share one, if it is over a day old.',
  },
  {
    what: 'A crash report',
    why: 'What failed when the app closed by itself, without your amounts, names, descriptions or notes. It is sent at the next start',
    removed: 'Once it is sent, or when you sign out.',
  },
  {
    what: 'Color scheme, accent color and app lock',
    why: 'How the app looks and whether it asks for your fingerprint, face or screen lock. The phone checks that, and Ledger only learns whether it worked',
    removed: 'When you remove the app.',
  },
]

const TOC = [
  { id: 'what-ledger-keeps', label: 'What Ledger keeps in your browser' },
  { id: 'removing-them', label: 'Removing them' },
  { id: 'android-app', label: 'What the Android app keeps' },
  { id: 'notifications', label: 'Notifications' },
]

export default function CookiesStoragePage() {
  return (
    <LegalPage
      title="Cookies and browser storage"
      lastUpdated={LAST_UPDATED}
      intro={
        <p>
          Ledger sets no cookies and uses no tracking or advertising technology. To work quickly and offline, it keeps
          the items below in your browser. They stay on this device and are not sent anywhere except as part of using
          Ledger.
        </p>
      }
      toc={TOC}
    >
      <div className="space-y-10">
        <section id="what-ledger-keeps" className="scroll-mt-8">
          <h2 className="mb-4 text-lg font-medium text-foreground">What Ledger keeps in your browser</h2>
          <dl className="divide-y divide-border/60 border-y border-border/60">
            {STORAGE_ROWS.map((row) => (
              <div key={row.what} className="space-y-1 py-3 text-sm">
                <dt className="font-medium text-foreground">{row.what}</dt>
                <dd className="text-muted-foreground leading-relaxed">{row.why}.</dd>
                <dd className="text-xs text-muted-foreground">
                  {row.keys.length > 0 && (
                    <>
                      {row.keys.map((key, i) => (
                        <span key={key}>
                          {i > 0 && ', '}
                          <code className="break-all rounded bg-muted px-1 py-0.5 text-xs text-foreground">{key}</code>
                        </span>
                      ))}{' '}
                      in{' '}
                    </>
                  )}
                  {row.where}. Removed: {row.removed.charAt(0).toLowerCase() + row.removed.slice(1)}
                </dd>
              </div>
            ))}
          </dl>
          <p className="mt-4 text-base text-ink-2">
            When you open Needs review in Activity, the copy of your data can include Quick Log drafts,
            including the phrases you entered, receipt references and the details awaiting review.
          </p>
        </section>

        <section id="removing-them" className="scroll-mt-8">
          <h2 className="mb-3 text-lg font-medium text-foreground">Removing them</h2>
          <p className="text-base text-ink-2">
            Your preferences, including Quick Log defaults and walkthrough progress, are kept in your account along
            with your Home layout, setup checklist, saved templates and card reminder history.
            Signing out removes your session, your data copy, changes waiting to sync, pending receipts and any
            older copy of those settings this browser still
            holds. Your theme, text size, accent color and the install banner choice stay on this device; to remove
            them, clear this site’s data in your browser settings. You can also see and clear each group in{' '}
            <Link to="/settings#browser-storage" className="text-primary underline underline-offset-2 transition-colors hover:text-foreground">
              Settings, This device
            </Link>
            .
          </p>
        </section>

        <section id="android-app" className="scroll-mt-8">
          <h2 className="mb-3 text-lg font-medium text-foreground">What the Android app keeps</h2>
          <p className="mb-4 text-base text-ink-2">
            The Android app keeps these in its own storage on the phone, where other apps cannot read them. They are
            not part of the phone’s backups.
          </p>
          <dl className="divide-y divide-border/60 border-y border-border/60">
            {PHONE_ROWS.map((row) => (
              <div key={row.what} className="space-y-1 py-3 text-sm">
                <dt className="font-medium text-foreground">{row.what}</dt>
                <dd className="text-muted-foreground leading-relaxed">{row.why}.</dd>
                <dd className="text-xs text-muted-foreground">Removed: {row.removed.charAt(0).toLowerCase() + row.removed.slice(1)}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-4 text-base text-ink-2">
            To remove all of it but the last, choose “Clear and sign out” in the app under Settings, This device. Removing the app
            from the phone removes everything. The widget on your home screen, if you add one, shows what you spent this
            cycle, unless the app lock is on.
          </p>
        </section>

        <section id="notifications" className="scroll-mt-8">
          <h2 className="mb-3 text-lg font-medium text-foreground">Notifications</h2>
          <p className="text-base text-ink-2">
            Card reminders, if you turn them on in Settings, are shown by your browser or by the Android app. Your account records each
            reminder once it is shown, so it appears on one of your devices, not on each. No notification service is
            involved.
          </p>
        </section>
      </div>
    </LegalPage>
  )
}
