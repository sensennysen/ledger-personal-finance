import { useRef } from 'react'
import { Pipette } from 'lucide-react'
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
  'aria-labelledby'?: string
}

/**
 * Swatch palette + a native color-input button for picking any custom color.
 * The "custom" swatch shows the currently selected color when it isn't in the palette.
 */
export function ColorPicker({ value, onChange, palette, className, ...control }: ColorPickerProps) {
  const inputRef = useRef<HTMLInputElement>(null)
  const isCustom = !palette.includes(value)

  return (
    <div role="group" {...control} className={cn('flex gap-2 flex-wrap items-center', className)}>
      {palette.map((c) => (
        <button
          key={c}
          type="button"
          onClick={() => onChange(c)}
          className="w-7 h-7 rounded-full border-2 transition-shadow hover:ring-2 hover:ring-input"
          style={{
            backgroundColor: c,
            borderColor: value === c ? 'var(--card)' : 'transparent',
            outline: value === c ? `2px solid ${c}` : 'none',
            outlineOffset: '2px',
          }}
          aria-label={c}
        />
      ))}

      {/* Custom color button */}
      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        className="w-7 h-7 rounded-full border-2 transition-shadow hover:ring-2 hover:ring-input flex items-center justify-center overflow-hidden relative"
        style={{
          backgroundColor: isCustom ? value : 'transparent',
          borderColor: isCustom ? 'var(--card)' : 'var(--border)',
          outline: isCustom ? `2px solid ${value}` : 'none',
          outlineOffset: '2px',
        }}
        aria-label="Custom color"
        title="Custom color…"
      >
        {!isCustom && <Pipette className="w-3.5 h-3.5 text-muted-foreground" />}
        <input
          ref={inputRef}
          type="color"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="sr-only"
          tabIndex={-1}
        />
      </button>
    </div>
  )
}
