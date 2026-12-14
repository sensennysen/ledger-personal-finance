import { AlertTriangle } from 'lucide-react'
import { LegalPage, LegalPageLink } from '@/components/legal/LegalPage'
import { ExportDataCard } from '@/components/legal/ExportDataCard'
import { cn } from '@/lib/utils'

// Wording approved by the product owner before commit (LED-189, OD-9; step 02 and the reading time,
// LED-142, 2026-10-05; rule OD-5). The error reports line (LED-258) is a draft the owner reviews in
// the epic-22 pull request.
const LAST_UPDATED = 'November 20, 2026'

const dataItems = [
  'Your name, email address and profile picture link, from Google at sign-in.',
  'Your accounts.',
  'Your transactions, with their notes and tags.',
  'Quick Log drafts with the original phrase or receipt photo, extracted details and review reason. Posted transactions include their Quick Log source and review status.',
  'Receipt images you attached.',
  'Categories, subcategories and budgets.',
  'Savings goals, loans and financed purchases with their payment allocations, and credit card payments.',
  'Auto-categorisation rules, saved filters and saved transaction templates.',
  'Exchange rates Ledger fetched or you typed.',
  'Error reports the app sent when something failed for you.',
  'Your settings: default currency, pay cycle, deficit setting, rate schedule, Home layout, preferences and setup checklist progress.',
  'Your Quick Log default accounts, walkthrough progress and request counter.',
  'The card reminders already shown to you, and your 13th month picks.',
]

const steps = [
  {
    number: '01',
    heading: 'Sign in to Ledger',
    body: 'Open Ledger and sign in with Google.',
  },
  {
    number: '02',
    heading: 'Open Settings',
    body: 'On a computer or tablet, click the gear icon at the top right. On a phone, tap your initials at the top and choose “All settings”, or open More and choose Settings. You can also press ⌘K (Ctrl+K on Windows) and search for Settings.',
  },
  {
    number: '03',
    heading: 'Choose “Delete my account”',
    body: 'It is in the Account section at the bottom of Settings. A confirmation dialog opens.',
  },
  {
    number: '04',
    heading: 'Type DELETE to confirm',
    body: 'Type DELETE and press “Delete forever”. When deletion completes, your account, your records and your receipt images are removed from the live Ledger project and cannot be recovered through the app.',
  },
]

const TOC = [
  { id: 'what-we-hold', label: 'Data we hold about you' },
  { id: 'how-to-delete', label: 'How to delete it' },
  { id: 'no-grace-period', label: 'There is no grace period' },
  { id: 'on-this-device', label: 'On this device' },
]

export default function DataDeletionPage() {
  return (
    <LegalPage
      current="data-deletion"
      title="Data Deletion Instructions"
      lastUpdated={LAST_UPDATED}
      readingTime
      intro={
        <p>
          You can delete your Ledger account and everything in it yourself, from Settings. No email request is
          needed. The transaction CSV includes posted Quick Log entries. To keep an unfinished Quick Log entry, copy its
          details from Activity before deleting your account.
        </p>
      }
      toc={TOC}
      aside={<ExportDataCard />}
    >
      <div className="space-y-10">
        {/* ── What we store ── */}
        <section id="what-we-hold" className="scroll-mt-8">
          <h2 className="text-base font-semibold text-foreground mb-4">Data we hold about you</h2>
          <ul className="space-y-2">
            {dataItems.map((item, i) => (
              <li key={i} className="flex gap-3 text-sm text-muted-foreground leading-relaxed">
                <span className="mt-2 shrink-0 w-1.5 h-1.5 rounded-full bg-muted-foreground/40" />
                {item}
              </li>
            ))}
          </ul>
        </section>

        {/* ── How to delete ── */}
        <section id="how-to-delete" className="scroll-mt-8">
          <h2 className="text-base font-semibold text-foreground mb-6">How to delete it</h2>
          <ol className="space-y-6">
            {steps.map((step, i) => {
              // Red marks only the irreversible step (LED-88).
              const destructive = i === steps.length - 1
              return (
                <li key={step.number} className="flex gap-5">
                  <div
                    className={cn(
                      'shrink-0 w-9 h-9 rounded-lg flex items-center justify-center text-xs font-medium tabular-nums',
                      !destructive && 'bg-muted text-foreground',
                    )}
                    style={{
                      fontFamily: "'DM Mono', monospace",
                      ...(destructive && { background: 'var(--expense-container)', color: 'var(--expense)' }),
                    }}
                  >
                    {step.number}
                  </div>
                  <div className="pt-1.5">
                    <p className="text-sm font-semibold text-foreground mb-1">{step.heading}</p>
                    <p className="text-sm text-muted-foreground leading-relaxed">{step.body}</p>
                  </div>
                </li>
              )
            })}
          </ol>
        </section>

        {/* ── No grace period ── */}
        <section
          id="no-grace-period"
          role="note"
          className="scroll-mt-8 rounded-xl border p-5 flex gap-4"
          style={{
            borderColor: 'var(--expense)',
            background: 'var(--expense-container)',
          }}
        >
          <AlertTriangle
            className="mt-0.5 shrink-0 w-5 h-5"
            style={{ color: 'var(--expense)' }}
            aria-hidden="true"
          />
          <div className="space-y-1">
            <h2 className="text-sm font-semibold text-foreground">There is no grace period</h2>
            <p className="text-sm text-muted-foreground leading-relaxed">
              Account deletion is permanent. Copies in the operator’s hosting backups follow the provider’s backup
              schedule. OpenAI handles any retained Quick Log request data under its own API data controls, described
              in the <LegalPageLink to="/privacy">Privacy Policy</LegalPageLink>.
            </p>
          </div>
        </section>

        {/* ── On this device ── */}
        <section id="on-this-device" className="scroll-mt-8">
          <h2 className="text-base font-semibold text-foreground mb-3">On this device</h2>
          <p className="text-sm text-muted-foreground leading-relaxed">
            Deleting signs you out on this device and clears this browser’s copy of your data, any changes waiting
            to sync and any receipt images waiting to upload. Your theme, text size and accent colour stay in this
            browser until you clear its site data. Other devices you signed in on keep their copies until
            you open Ledger there or clear them.
          </p>
        </section>
      </div>
    </LegalPage>
  )
}
