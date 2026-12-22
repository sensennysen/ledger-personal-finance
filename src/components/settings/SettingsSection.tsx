import type { ReactNode } from 'react'
import { SETTINGS_SECTIONS, type SettingsSectionId } from '@/lib/settingsSections'

/** One section of Settings: its name and a quiet line on the left, its controls on the right. */
export function SettingsSection({ id, note, children }: { id: SettingsSectionId; note?: ReactNode; children: ReactNode }) {
  const label = SETTINGS_SECTIONS.find((section) => section.id === id)!.label
  return (
    <section
      id={id}
      tabIndex={-1}
      aria-labelledby={`${id}-title`}
      className="grid scroll-mt-4 gap-4 rounded-xl border border-border bg-card p-4 outline-none md:grid-cols-[minmax(0,1fr)_minmax(0,2.25fr)] md:gap-6 md:p-6"
    >
      {/* On a phone the section is the page, and its name is the page's title. */}
      <div className={note ? 'min-w-0' : 'min-w-0 max-md:sr-only'}>
        <h2 id={`${id}-title`} className="text-title font-medium max-md:sr-only">{label}</h2>
        {note && <p className="text-meta text-muted-foreground md:mt-1">{note}</p>}
      </div>
      <div className="min-w-0 space-y-4">{children}</div>
    </section>
  )
}

/** A setting that is a line of text and one control. */
export function SettingRow({ title, note, children }: { title: ReactNode; note?: ReactNode; children?: ReactNode }) {
  return (
    <li className="flex min-h-14 flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b border-border py-2 first:pt-0 last:border-0 last:pb-0">
      <div className="min-w-0 flex-1 basis-52">
        <p className="text-sm">{title}</p>
        {note && <p className="text-meta text-muted-foreground">{note}</p>}
      </div>
      {children}
    </li>
  )
}
