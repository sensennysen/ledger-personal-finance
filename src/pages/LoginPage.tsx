import { useEffect, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { Download } from 'lucide-react'
import { useAuth } from '@/contexts/AuthContext'
import { useInstallPrompt } from '@/hooks/useInstallPrompt'
import { LedgerMark } from '@/components/brand/LedgerMark'
import { LoginPreview } from '@/components/login/LoginPreview'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { supabase } from '@/lib/supabase'
import { oauthErrorFromSearch, type OAuthErrorMessage } from '@/lib/oauthErrors'
import { describeOAuthStartFailure } from '@/lib/authErrors'

const link = 'text-primary underline underline-offset-2 hover:text-foreground'

// Email/password sign-in for the local Supabase stack. Only rendered when
// import.meta.env.DEV is true, so it is stripped from production builds.
// Defaults match the demo user created by supabase/seed.sql.
function DevPasswordLogin() {
  const [email, setEmail] = useState('demo@ledger.local')
  const [password, setPassword] = useState('ledger-demo-123')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault()
    setSubmitting(true)
    setError(null)
    const { error } = await supabase.auth.signInWithPassword({ email, password })
    if (error) setError(error.message)
    setSubmitting(false)
  }

  return (
    <form
      onSubmit={(event) => void handleSubmit(event)}
      className="space-y-3 rounded-xl border border-dashed border-border p-4"
      aria-label="Development sign-in"
    >
      <p className="text-xs font-medium text-muted-foreground">
        Development only, seeded login
      </p>
      <Input
        type="email"
        value={email}
        onChange={(event) => setEmail(event.target.value)}
        autoComplete="username"
        aria-label="Email"
      />
      <Input
        type="password"
        value={password}
        onChange={(event) => setPassword(event.target.value)}
        autoComplete="current-password"
        aria-label="Password"
      />
      {error && (
        <p role="alert" className="text-meta" style={{ color: 'var(--expense)' }}>
          {error}
        </p>
      )}
      <Button type="submit" variant="outline" className="w-full" disabled={submitting}>
        {submitting ? 'Signing in…' : 'Sign in with email'}
      </Button>
    </form>
  )
}

export default function LoginPage() {
  const { signInWithGoogle, loading, authError: sessionError } = useAuth()
  const { canInstall, install } = useInstallPrompt()
  // `loading` is the first session lookup, not a sign-in: the page renders during it (it sits outside
  // ProtectedRoutes), so "Signing in…" belongs to the click alone (LED-144).
  const [isSigningIn, setIsSigningIn] = useState(false)

  const [startError, setStartError] = useState<OAuthErrorMessage | null>(null)

  // Back from Google out of the browser's page cache restores this state with the button still disabled.
  useEffect(() => {
    const onPageShow = (event: PageTransitionEvent) => {
      if (event.persisted) setIsSigningIn(false)
    }
    window.addEventListener('pageshow', onPageShow)
    return () => window.removeEventListener('pageshow', onPageShow)
  }, [])

  const handleSignIn = async () => {
    setStartError(null)
    setIsSigningIn(true)
    const { started } = await signInWithGoogle()
    // On success the browser is leaving for Google, so the button stays disabled until it does (LED-196).
    if (started) return
    setStartError(describeOAuthStartFailure(navigator.onLine))
    setIsSigningIn(false)
  }

  // Only the `error` code is read; the provider's description is never shown.
  const oauthError = startError ?? oauthErrorFromSearch(window.location.search)

  return (
    <div className="flex min-h-dvh flex-col bg-background lg:grid lg:grid-cols-[minmax(0,17fr)_minmax(0,19fr)]">
      <main className="flex flex-col justify-between gap-10 bg-card px-6 py-8 sm:px-10 lg:py-10 xl:px-22">
        <div className="-ml-2 flex items-center gap-1 text-lg font-medium">
          <LedgerMark decorative className="size-10 text-foreground" />
          Ledger
        </div>

        <div className="max-w-110 space-y-6">
          <div>
            <h1 className="text-3xl leading-10 font-medium tracking-tight text-balance sm:text-display sm:leading-12">
              Budget from payday to payday, across every account
            </h1>
            <p className="mt-4 text-base text-ink-2">
              Cash, cards, savings and loans in one ledger. Import statements from BDO, BPI and Metrobank, or type entries yourself.
            </p>
          </div>

          {(oauthError || sessionError) && (
            <div role="alert" className="rounded-md border border-expense bg-expense-container px-4 py-3 text-sm">
              {oauthError ? (
                <>
                  <p className="font-medium text-expense">{oauthError.title}</p>
                  <p className="mt-0.5 text-foreground">{oauthError.body}</p>
                </>
              ) : (
                <p className="text-expense">{sessionError?.message}</p>
              )}
            </div>
          )}

          <button
            onClick={() => void handleSignIn()}
            disabled={loading || isSigningIn}
            className="flex h-12 w-full items-center justify-center gap-2 rounded-md border border-google-line bg-google-surface px-5 text-sm font-medium text-google-ink transition-colors duration-(--dur-base) outline-none focus-visible:ring-3 focus-visible:ring-ring enabled:hover:bg-google-surface-hover disabled:cursor-not-allowed disabled:border-disabled disabled:bg-disabled disabled:text-disabled-foreground"
          >
            {/* Google logo */}
            <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
              <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4"/>
              <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/>
              <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05"/>
              <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/>
            </svg>
            {isSigningIn ? 'Signing in…' : 'Continue with Google'}
          </button>

          {/* Each legal page once (LED-189): three where they matter, two beside them. */}
          <p className="text-meta text-muted-foreground">
            By signing in you agree to the <Link to="/terms" className={link}>Terms</Link> and{' '}
            <Link to="/privacy" className={link}>Privacy Policy</Link>. You can{' '}
            <Link to="/data-deletion" className={link}>delete your data</Link> at any time. See also{' '}
            <Link to="/cookies" className={link}>cookies and storage</Link> and <Link to="/notices" className={link}>notices</Link>.
          </p>

          {import.meta.env.DEV && <DevPasswordLogin />}
        </div>

        {/* Offered only while the browser can install it, gone once it is installed. */}
        <div className="flex min-h-9 flex-wrap items-center justify-between gap-3 text-meta text-ink-2">
          {canInstall && (
            <>
              <span>Works offline once installed</span>
              <Button variant="ghost" onClick={() => void install()}><Download />Install Ledger</Button>
            </>
          )}
        </div>
      </main>

      <section aria-label="What Ledger looks like" className="flex items-center justify-center px-6 py-10 sm:px-10 xl:px-18">
        <LoginPreview />
      </section>
    </div>
  )
}
