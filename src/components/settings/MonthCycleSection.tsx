import { SettingsSection } from '@/components/settings/SettingsSection'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { useFirstRunChecklist } from '@/hooks/useFirstRunChecklist'
import { useMonthCycle } from '@/hooks/useMonthCycle'
import { ordinal } from '@/lib/accountFormHints'

export function MonthCycleSection() {
  const { startDay, setStartDay } = useMonthCycle()
  const { confirmCycle } = useFirstRunChecklist()
  return (
    <SettingsSection id="month-cycle" note="Budgets and reports follow this">
      <div className="space-y-2">
        <Label htmlFor="month-cycle-start">Starts on day</Label>
        <Select
          value={String(startDay)}
          onValueChange={(value) => {
            setStartDay(Number(value))
            confirmCycle()
          }}
        >
          <SelectTrigger id="month-cycle-start"><SelectValue /></SelectTrigger>
          <SelectContent>
            {Array.from({ length: 28 }, (_, index) => String(index + 1)).map((day) => (
              <SelectItem key={day} value={day}>{day}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <p className="text-meta text-ink-2">
        {startDay === 1
          ? 'Runs from the 1st to the last day of the month'
          : `Runs from the ${ordinal(startDay)} to the ${ordinal(startDay - 1)} of the next month`}
      </p>
    </SettingsSection>
  )
}
