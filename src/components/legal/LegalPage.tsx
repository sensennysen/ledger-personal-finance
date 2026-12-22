import { useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { Link, NavLink } from 'react-router-dom'
import { LedgerMark } from '@/components/brand/LedgerMark'
import { useActiveSection } from '@/hooks/useActiveSection'
import { cn } from '@/lib/utils'
import { readingMinutes } from '@/lib/readingTime'
import { legalSectionId, type LegalSection, type LegalTocItem } from '@/lib/legalSections'

// One document layout for the legal pages (LED-88, design 24a; Cookies and Notices added by LED-189).
// A tab row cross-links them; the article keeps a reading measure, and at
// xl the freed width carries an "On this page" rail plus an optional aside.

type LegalDoc = 'privacy' | 'terms' | 'data-deletion' | 'cookies' | 'notices'

const DOCS: { id: LegalDoc; label: string; to: string }[] = [
  { id: 'privacy', label: 'Privacy', to: '/privacy' },
  { id: 'terms', label: 'Terms', to: '/terms' },
  { id: 'data-deletion', label: 'Data deletion', to: '/data-deletion' },
  { id: 'cookies', label: 'Cookies', to: '/cookies' },
  { id: 'notices', label: 'Notices', to: '/notices' },
]

interface LegalPageProps {
  title: string
  intro?: ReactNode
  lastUpdated: string
  toc: LegalTocItem[]
  /** Rendered in the rail at xl, and above the document below it. */
  aside?: ReactNode
  /** Show "N minute read" beside the date, counted from the title, intro and body (LED-142, 24a). */
  readingTime?: boolean
  children: ReactNode
}

export function LegalPage({ title, intro, lastUpdated, toc, aside, readingTime = false, children }: LegalPageProps) {
  const headRef = useRef<HTMLDivElement>(null)
  const bodyRef = useRef<HTMLDivElement>(null)
  const [minutes, setMinutes] = useState<number | null>(null)
  useLayoutEffect(() => {
    if (!readingTime) return
    // The "On this page" chips and the date line sit inside the head block; they are not reading.
    const head = headRef.current?.cloneNode(true) as HTMLElement | undefined
    head?.querySelectorAll('nav, [data-legal-meta]').forEach((node) => node.remove())
    setMinutes(readingMinutes(`${head?.textContent ?? ''} ${bodyRef.current?.textContent ?? ''}`))
  }, [readingTime, title, intro, children])
  const { active, pin } = useActiveSection(toc.map((item) => item.id))
  const list = (
    <ul>
      {toc.map((item) => (
        <li key={item.id}>
          <a
            href={`#${item.id}`}
            onClick={() => pin(item.id)}
            aria-current={active === item.id ? 'true' : undefined}
            className={cn(
              'block py-1.5 text-sm transition-colors',
              active === item.id ? 'lg:font-medium lg:text-accent-foreground' : 'hover:text-foreground',
              'text-ink-2',
            )}
          >
            {item.label}
          </a>
        </li>
      ))}
    </ul>
  )
  return (
    <div className="min-h-dvh bg-card">
      <header className="border-b border-border">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center gap-x-4 gap-y-1 px-4 py-2 md:px-6">
          <Link to="/" aria-label="Open Ledger" className="-ml-1.5 flex h-10 items-center gap-1 rounded-md text-base font-medium text-foreground">
            <LedgerMark decorative className="size-8" />
            Ledger
          </Link>
          <nav aria-label="Legal documents" className="scrollbar-none flex min-w-0 items-center gap-1 overflow-x-auto max-md:-mx-4 max-md:w-dvw max-md:px-4">
            {DOCS.map((doc) => (
              <NavLink
                key={doc.id}
                to={doc.to}
                className={({ isActive }) => cn(
                  'flex h-9 shrink-0 items-center rounded-md px-3 text-sm font-medium transition-colors',
                  isActive ? 'bg-accent text-accent-foreground' : 'text-ink-2 hover:bg-muted hover:text-foreground',
                )}
              >
                {doc.label}
              </NavLink>
            ))}
          </nav>
        </div>
      </header>

      <div
        className={cn(
          'mx-auto grid max-w-5xl gap-8 px-4 py-8 md:px-6 md:py-12',
          '[grid-template-areas:"head"_"rail"_"body"]',
          'lg:grid-cols-[minmax(0,40rem)_minmax(0,1fr)] lg:grid-rows-[auto_1fr] lg:gap-x-16',
          'lg:[grid-template-areas:"head_rail"_"body_rail"]',
        )}
      >
        <div ref={headRef} className="[grid-area:head]">
          <h1 className="text-3xl leading-10 font-medium tracking-tight">{title}</h1>
          <p data-legal-meta className="mt-2 text-sm text-muted-foreground">
            Last updated {lastUpdated}{minutes !== null && `, ${minutes} minute read`}
          </p>
          {intro && <div className="mt-6 text-base text-ink-2">{intro}</div>}
          {toc.length > 0 && (
            <nav aria-label="On this page" className="mt-6 lg:hidden">
              <details className="rounded-md border border-border px-4 py-2">
                <summary className="cursor-pointer py-1 text-sm font-medium">On this page</summary>
                {list}
              </details>
            </nav>
          )}
        </div>

        {(toc.length > 0 || aside) && (
          <aside className="space-y-8 [grid-area:rail] empty:hidden lg:sticky lg:top-8 lg:self-start">
            {toc.length > 0 && (
              <nav aria-label="On this page" className="hidden lg:block">
                <p className="mb-2 text-meta font-medium">On this page</p>
                {list}
              </nav>
            )}
            {aside}
          </aside>
        )}

        <article ref={bodyRef} className="[grid-area:body]">
          {children}
          <footer className="mt-12 border-t border-border pt-6 text-meta text-muted-foreground">© {new Date().getFullYear()} Ledger</footer>
        </article>
      </div>
    </div>
  )
}

const LINK = 'text-primary underline underline-offset-2 transition-colors hover:text-foreground'

/** An outside link in legal text. */
export function LegalLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noreferrer" className={LINK}>
      {children}
    </a>
  )
}

/** A link to another page of the app in legal text. */
export function LegalPageLink({ to, children }: { to: string; children: ReactNode }) {
  return (
    <Link to={to} className={LINK}>
      {children}
    </Link>
  )
}

/** Numbered prose sections, as Privacy and Terms use them. */
export function LegalSections({ sections }: { sections: LegalSection[] }) {
  return (
    <div className="space-y-8">
      {sections.map((section) => (
        <section key={section.title} id={legalSectionId(section.title)} className="scroll-mt-8">
          <h2 className="mb-3 text-lg font-medium text-foreground">{section.title}</h2>
          {Array.isArray(section.content) ? (
            <ul className="list-disc space-y-4 pl-5 text-base text-ink-2">
              {section.content.map((item, i) => <li key={i}>{item}</li>)}
            </ul>
          ) : (
            <p className="text-base text-ink-2">{section.content}</p>
          )}
        </section>
      ))}
    </div>
  )
}
