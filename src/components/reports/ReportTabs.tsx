import { useLocation, useNavigate } from 'react-router-dom'
import { PageSwitch } from '@/components/layout/PageActions'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { reportTabHref, type ReportTab } from '@/lib/reportTabs'

/** Reports' three views, 13th month pay among them: beside the heading, or on their own line on phones. */
export function ReportTabs({ value }: { value: ReportTab }) {
  const navigate = useNavigate()
  const { search } = useLocation()
  return (
    <PageSwitch>
      <Tabs value={value} onValueChange={(next) => navigate(reportTabHref(next as ReportTab, search))}>
        <TabsList className="max-md:w-full" aria-label="Reports view">
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="analytics">Analytics</TabsTrigger>
          <TabsTrigger value="thirteenth">13th month</TabsTrigger>
        </TabsList>
      </Tabs>
    </PageSwitch>
  )
}
