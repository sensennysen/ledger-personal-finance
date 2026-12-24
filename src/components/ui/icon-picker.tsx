import { useRef, useState, type ComponentProps } from 'react'
import { Toggle } from '@base-ui/react/toggle'
import { ToggleGroup } from '@base-ui/react/toggle-group'
import { ChevronDown } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { CategoryIcon } from '@/components/ui/category-icon'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { CATEGORY_GLYPHS, categoryGlyph, glyphEmoji, type CategoryGlyph } from '@/lib/categoryGlyph'

type IconPickerProps = Omit<ComponentProps<typeof Button>, 'value' | 'onChange' | 'children'> & {
  value: string | null
  onValueChange: (icon: string) => void
}

/** The icon of a category or goal: a button that shows it and opens the set to choose from. */
export function IconPicker({ value, onValueChange, ...props }: IconPickerProps) {
  const [open, setOpen] = useState(false)
  const chosen = useRef<HTMLButtonElement>(null)
  const selected = categoryGlyph(value)
  const label = CATEGORY_GLYPHS.find(({ id }) => id === selected)?.label ?? 'Choose an icon'
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        render={
          <Button type="button" variant="outline" aria-description={label} {...props}>
            <CategoryIcon icon={value} />
            <span className="truncate">{label}</span>
            <ChevronDown className="text-muted-foreground" />
          </Button>
        }
      />
      <PopoverContent align="start" sideOffset={8} initialFocus={() => chosen.current ?? true} className="max-h-72 w-72 overflow-y-auto overscroll-contain">
        <ToggleGroup
          aria-label="Icon"
          value={selected ? [selected] : []}
          onValueChange={([id]) => {
            // Pressing the chosen icon again keeps it.
            if (id) onValueChange(glyphEmoji(id as CategoryGlyph))
            setOpen(false)
          }}
          className="grid grid-cols-6"
        >
          {CATEGORY_GLYPHS.map(({ id, label: name }) => (
            <Toggle
              key={id}
              ref={id === selected ? chosen : undefined}
              value={id}
              aria-label={name}
              title={name}
              className="flex h-11 cursor-pointer items-center justify-center rounded-md border border-transparent transition-colors outline-none hover:bg-muted focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 data-pressed:bg-accent data-pressed:text-accent-foreground"
            >
              <CategoryIcon icon={glyphEmoji(id)} className="text-current [&_svg]:size-5" />
            </Toggle>
          ))}
        </ToggleGroup>
      </PopoverContent>
    </Popover>
  )
}
