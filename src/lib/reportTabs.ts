export type ReportTab = 'overview' | 'analytics' | 'thirteenth'

/** 13th month pay is a tab of Reports with a page of its own (LED-372). */
export const REPORT_TAB_PATHS: Record<ReportTab, string> = {
  overview: '/reports',
  analytics: '/reports?view=analytics',
  thirteenth: '/thirteenth-month',
}

/** The tab a Reports address opens; anything it does not name is Overview. */
export function resolveReportTab(view?: string | null): 'overview' | 'analytics' {
  return view === 'analytics' ? 'analytics' : 'overview'
}

/** Where a tab goes from here: Overview and Analytics share the picked dates, 13th month runs by year. */
export function reportTabHref(tab: ReportTab, search: string): string {
  if (tab === 'thirteenth') return REPORT_TAB_PATHS.thirteenth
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
