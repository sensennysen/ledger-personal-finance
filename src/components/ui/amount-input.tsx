import { useState, type ComponentProps } from 'react'
import { Input } from '@/components/ui/input'
import { UNREADABLE_AMOUNT, readAmount, sameAmount, showAmount } from '@/lib/amountText'

type AmountInputProps = Omit<ComponentProps<'input'>, 'type' | 'value' | 'onChange' | 'min' | 'max' | 'step'> & {
  value: unknown
  /** The amount as plain decimal text, '' when empty, or UNREADABLE_AMOUNT. */
  onValueChange: (value: string) => void
  /** Allows for a minus sign, which a phone's decimal keypad may not have. */
  signed?: boolean
  /** Without the box, for a field that draws its own. */
  bare?: boolean
}

/**
 * An amount typed and shown in the number format chosen in Settings. A number input cannot do this: it reads
 * separators by the browser's language, so "12,50" became 1250.
 */
export function AmountInput({ value, onValueChange, onBlur, placeholder, signed = false, bare = false, ...props }: AmountInputProps) {
  const [draft, setDraft] = useState<{ text: string; given: string } | null>(null)
  const Control = bare ? 'input' : Input
  return (
    <Control
      autoComplete="off"
      {...props}
      type="text"
      inputMode={signed ? 'text' : 'decimal'}
      placeholder={placeholder && (showAmount(placeholder) || placeholder)}
      value={draft && sameAmount(draft.given, value) ? draft.text : showAmount(value)}
      onChange={(event) => {
        const text = event.target.value
        const given = readAmount(text)
        setDraft({ text, given })
        onValueChange(given)
      }}
      onBlur={(event) => {
        // Text that could not be read stays, so it can be corrected.
        setDraft((current) => (current?.given === UNREADABLE_AMOUNT ? current : null))
        onBlur?.(event)
      }}
    />
  )
}
