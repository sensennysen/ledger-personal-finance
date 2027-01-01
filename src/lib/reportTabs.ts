export type ReportTab = 'overview' | 'analytics'

/** The tab a Reports address opens; anything it does not name is Overview. */
export function resolveReportTab(view?: string | null): ReportTab {
  return view === 'analytics' ? 'analytics' : 'overview'
}

/** Where a tab goes from here: Overview and Analytics share the picked dates. */
export function reportTabHref(tab: ReportTab, search: string): string {
  const current = new URLSearchParams(search)
  const next = new URLSearchParams()
  if (tab === 'analytics') next.set('view', 'analytics')
  for (const key of ['from', 'to']) {
    const value = current.get(key)
    if (value) next.set(key, value)
  }
  const query = next.toString()
  return query ? `/reports?${query}` : '/reports'
}
