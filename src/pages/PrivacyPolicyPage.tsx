import { LegalLink, LegalPage, LegalPageLink, LegalSections } from '@/components/legal/LegalPage'
import { LEDGER_ISSUES_URL, legalToc, type LegalSection } from '@/lib/legalSections'

// Wording approved by the product owner before commit (LED-189, OD-9; rule OD-5). Every statement
// is checked against the code: tests/legalPages.test.mjs ties the hosts to the CSP. The settings moved
// to the account (LED-263 to LED-268) were approved by the owner on 2026-10-06. The LED-257 and LED-258
// additions (saved transaction templates, error reports) are drafts the owner reviews in the epic-22
// pull request.
// The owner approved the lines on the Android app (LED-437) on 2027-01-01.
const LAST_UPDATED = 'January 1, 2027'

const sections: LegalSection[] = [
  {
    title: '1. What Ledger stores',
    content: [
      'Your name, email address and profile picture link, received from Google when you sign in.',
      'The records you enter: accounts and their balances; transactions, with their notes, tags and receipt images; categories and subcategories; budgets; savings goals; loans and financed purchases; credit card payments; auto-categorization rules; saved filters; saved transaction templates; and the exchange rates Ledger fetched or you typed.',
      'Quick Log drafts contain the phrase or receipt photo you submitted, the details Ledger extracted and the reason the entry needs review. Posted Quick Log transactions include their source and review status. For captured receipts, Ledger also attaches the photo and may keep the detected payment method in the entry notes. Ledger stores your Quick Log default accounts, walkthrough progress and a request counter to enforce rate limits.',
      'Your settings: default currency, pay cycle, budget deficit setting, rate refresh schedule, Home widget order and which widgets show, number and date format, list views, the large-transaction threshold, whether card reminders are on, and whether you finished or dismissed the setup checklist. Also the card reminders already shown to you. Your theme, text size and accent color stay in your browser. The Android app keeps its theme, accent color and app lock on the phone.',
      'When something in the app fails while you are signed in, an error report: what failed, with numbers, quoted text and ids taken out; the page’s path; the app version; and your browser’s name and version, or in the Android app the phone’s model and Android version. It never includes your amounts, names, descriptions or notes. Only the operator can read these reports.',
      'Ledger shows no ads and uses no tools to track app usage for audience measurement.',
    ],
  },
  {
    title: '2. How it is used',
    content:
      'Ledger uses your data to sign you in, store and display your records, calculate balances and reports, and provide reminders. When you use Quick Log or Capture Receipt, Ledger uses the submitted text or photo to extract transaction details and match your accounts and categories. Your data is not sold, rented or shared for marketing.',
  },
  {
    title: '3. Where it is stored',
    content:
      'Your records are in the operator’s Supabase project: a PostgreSQL database and a private storage bucket for receipt images. Row-level security lets each signed-in user read and change only their own rows, and everything travels over HTTPS. Ledger does not connect to banks and does not store bank passwords or card numbers.',
  },
  {
    title: '4. Services Ledger uses',
    content: [
      <>
        <strong className="font-medium text-foreground">Supabase</strong> (the operator’s project): everything in
        section 1, plus the sign-in session. Each request carries an app identifier (X-Client-ID: ledger-web-v1, or
        ledger-android-v1 from the Android app). As with any website or app, Supabase sees your IP address and browser or
        app details.
      </>,
      <>
        <strong className="font-medium text-foreground">Google sign-in</strong> (accounts.google.com, through
        Supabase): Google sees that you are signing in to this copy of Ledger. Ledger receives your name, email address
        and profile picture link, never your Google password. On
        Android, you sign in with a Google account that is on the phone, and Google’s own window asks which. Ledger shows your initials rather than loading the
        picture from Google.
      </>,
      <>
        <strong className="font-medium text-foreground">Frankfurter exchange rates</strong> (api.frankfurter.dev):
        only while you are signed in and hold an account in a currency other than your default, on the schedule you
        pick in Settings (every time you open Ledger, once a day by default, once a week, or only when you press
        Refresh). It receives the currency codes (your default currency and your other accounts’ currencies), your IP
        address and browser or app details, and this site’s address when the request comes from a browser. Never your amounts,
        names or transactions.
      </>,
      <>
        <strong className="font-medium text-foreground">Google Fonts</strong> (fonts.googleapis.com,
        fonts.gstatic.com): the app’s fonts are loaded from Google, which receives your IP address, browser details and
        this site’s address. The app keeps a copy for a year so they are not fetched on every visit. The Android app uses
        the phone’s own fonts and does not contact Google Fonts.
      </>,
      <>
        <strong className="font-medium text-foreground">OpenAI</strong> (Quick Log). When you submit a Quick Log
        entry, Ledger’s Supabase Edge Function sends OpenAI your transaction text, your local date and number
        format, and your category and subcategory names, category types and parent relationships. In the
        current Quick Log form, it also sends your active account names, types and currencies. Ledger uses
        references generated for that request to match accounts and categories and sends no database IDs,
        balances, or transaction history alongside those fields.
      </>,
      <>
        When you choose Capture Receipt, the same service sends the whole photo to OpenAI, along with the
        local date, number format and account and category details described above. The photo may show other
        information printed on the receipt. Ledger saves it in its private receipt storage so you can open it
        from the saved entry or draft.
      </>,
      <>
        Ledger sets the OpenAI API’s response storage option to off. OpenAI may still retain content for abuse
        monitoring, generally for up to 30 days under its default settings, with exceptions described in its{' '}
        <LegalLink href="https://developers.openai.com/api/docs/guides/your-data">API data controls</LegalLink>.
        OpenAI says it uses API data to train models only if the API customer opts in.
      </>,
    ],
  },
  {
    title: '5. Your choices',
    content: [
      <>
        Download available CSV exports, including posted Quick Log transactions, from the{' '}
        <LegalPageLink to="/data-deletion">Data deletion</LegalPageLink> page.
      </>,
      'Use manual transaction entry if you prefer to enter details yourself. You can edit or delete posted transactions and finish or discard Quick Log drafts in Activity.',
      <>
        Delete your Ledger account and its stored records from Settings. See{' '}
        <LegalPageLink to="/data-deletion">Data deletion</LegalPageLink>.
      </>,
      'For anything else about your data, ask the operator of this copy. Questions about the Ledger software itself go to the project’s GitHub issues (below).',
    ],
  },
  {
    title: '6. How long data is kept',
    content:
      'Ledger keeps your records until you delete them or the operator removes them. Account deletion removes records, Quick Log drafts and receipt images from the live Ledger project. Copies in hosting backups follow the provider’s backup schedule. OpenAI handles any retained API data under the controls described in section 4.',
  },
  {
    title: '7. Cookies and browser storage',
    content: (
      <>
        Ledger sets no cookies. It keeps your sign-in session, settings, a short-lived copy of your data for fast and
        offline use, and changes waiting to sync in your browser’s storage. The{' '}
        <LegalPageLink to="/cookies">Cookies and storage</LegalPageLink> page lists every item, and what the Android app
        keeps on the phone.
      </>
    ),
  },
  {
    title: '8. The Android app',
    content: [
      'The Android app works with the same account and the same records as the web app. If you turn on card reminders, it asks for permission to show notifications. It also uses the internet and, if you turn on the app lock, the phone’s fingerprint, face or screen lock. It runs briefly in the background: each morning to refresh your records, add repeating entries that are due, close card statements and check for reminders, and at other times to send your changes or update the widget.',
      'It has no access to your camera or gallery. When you choose to take a photo of a receipt, the phone’s own camera app opens and hands over that one photo. When you pick or share one, Ledger gets only that one. It removes the location a camera may have written into the photo before uploading it.',
      'A reminder names the card and the day, never an amount.',
    ],
  },
  {
    title: '9. Children',
    content: 'Ledger is not meant for anyone under 13.',
  },
  {
    title: '10. Changes',
    content: 'When this policy changes, the date at the top changes too.',
  },
  {
    title: '11. Contact',
    content: (
      <>
        For your data in this copy of Ledger, contact its operator. For the Ledger software, open an issue at{' '}
        <LegalLink href={LEDGER_ISSUES_URL}>{LEDGER_ISSUES_URL.replace('https://', '')}</LegalLink>.
      </>
    ),
  },
]

export default function PrivacyPolicyPage() {
  return (
    <LegalPage
      title="Privacy Policy"
      lastUpdated={LAST_UPDATED}
      intro={
        <p>
          Ledger is open-source personal finance software. Anyone can run their own copy, so each copy has an operator:
          the person or organization that set it up. This policy explains what the Ledger software stores, which
          services it uses, and how to take your data out or delete it. The operator of this copy is
          responsible for how they host it.
        </p>
      }
      toc={legalToc(sections)}
    >
      <LegalSections sections={sections} />
    </LegalPage>
  )
}
