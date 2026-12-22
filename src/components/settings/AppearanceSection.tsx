import type { ReactNode } from 'react'
import { useTheme, type FontSize } from '@/contexts/ThemeContext'
import { SettingsSection } from '@/components/settings/SettingsSection'
import { ColorPicker } from '@/components/ui/color-picker'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { DEFAULT_ACCENT, SWATCHES } from '@/lib/swatches'
import { FONT_SIZE_LABELS, THEME_LABELS } from '@/components/settings/settingLabels'

function Choice<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: Record<T, string>; onChange: (value: T) => void }) {
  return (
    <Field label={label}>
      <Tabs value={value} onValueChange={(next) => onChange(next as T)}>
        <TabsList aria-label={label} className="max-md:h-11 max-md:w-full">
          {(Object.keys(options) as T[]).map((option) => (
            <TabsTrigger key={option} value={option} className="whitespace-nowrap max-md:px-1">{options[option]}</TabsTrigger>
          ))}
        </TabsList>
      </Tabs>
    </Field>
  )
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="space-y-2">
      <p className="text-sm font-medium">{label}</p>
      {children}
    </div>
  )
}

export function AppearanceSection() {
  const { themePreference, setTheme, fontSize, setFontSize, accentColor, setAccentColor } = useTheme()
  return (
    <SettingsSection id="appearance">
      <Choice label="Color scheme" value={themePreference} options={THEME_LABELS} onChange={setTheme} />
      <Choice<FontSize> label="Text size" value={fontSize} options={FONT_SIZE_LABELS} onChange={setFontSize} />
      <Field label="Accent color">
        <ColorPicker aria-label="Accent color" value={accentColor} onChange={setAccentColor} palette={[DEFAULT_ACCENT, ...SWATCHES]} />
      </Field>
    </SettingsSection>
  )
}
