import { useRef } from 'react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

interface ColorPickerProps {
  value: string
  onChange: (color: string) => void
  palette: readonly string[]
  className?: string
  /** From FormControl: the field's id and ARIA land on the swatch group (QA-002). */
  id?: string
  'aria-describedby'?: string
  'aria-invalid'?: boolean
  'aria-label'?: string
  'aria-labelledby'?: string
}

const SWATCH = 'size-7 rounded-full border-2 border-card ring-2 transition-shadow'

/** Swatches, and a button for any other color. A color outside the palette gets a swatch of its own. */
export function ColorPicker({ value, onChange, palette, className, ...control }: ColorPickerProps) {
  const inputRef = useRef<HTMLInputElement>(null)
  const colors = palette.includes(value) ? palette : [...palette, value]

  return (
    <div role="group" {...control} className={cn('flex flex-wrap items-center gap-2', className)}>
      {colors.map((color) => (
        <button
          key={color}
          type="button"
          onClick={() => onChange(color)}
          className={cn(SWATCH, value === color ? 'ring-foreground' : 'ring-transparent hover:ring-input')}
          style={{ backgroundColor: color }}
          aria-label={color}
          aria-pressed={value === color}
        />
      ))}
      <Button type="button" variant="outline" size="sm" onClick={() => inputRef.current?.click()}>
        Custom
        <input
          ref={inputRef}
          type="color"
          value={value}
          onChange={(event) => onChange(event.target.value)}
          className="sr-only"
          aria-label="Custom color"
          tabIndex={-1}
        />
      </Button>
    </div>
  )
}
