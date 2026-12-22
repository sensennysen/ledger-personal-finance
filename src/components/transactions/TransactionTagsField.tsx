import { X } from 'lucide-react'

interface TransactionTagsFieldProps {
  tags: string[]
  tagInput: string
  setTagInput: (value: string) => void
  addTag: () => void
  removeTag: (tag: string) => void
}

export function TransactionTagsField({
  tags,
  tagInput,
  setTagInput,
  addTag,
  removeTag,
}: TransactionTagsFieldProps) {
  return (
    <div className="space-y-2">
      <label htmlFor="transaction-tags" className="text-sm leading-none font-medium">Tags</label>
      <div className="flex min-h-11 flex-wrap items-center gap-1.5 rounded-md border border-input bg-card px-2 py-1.5 focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/50">
        {tags.map((tag) => (
          <span
            key={tag}
            className="inline-flex items-center gap-1 rounded-sm bg-muted px-2 py-1 text-xs text-ink-2"
          >
            {tag}
            <button type="button" aria-label={`Remove ${tag}`} className="rounded-xs hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring focus-visible:outline-none" onClick={() => removeTag(tag)}>
              <X className="size-3.5" />
            </button>
          </span>
        ))}
        <input
          id="transaction-tags"
          value={tagInput}
          onChange={(event) => setTagInput(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter' || event.key === ',') {
              event.preventDefault()
              addTag()
            }
          }}
          onBlur={addTag}
          placeholder={tags.length === 0 ? 'Add tags' : ''}
          className="min-w-0 basis-full bg-transparent text-sm outline-none placeholder:text-muted-foreground sm:min-w-[140px] sm:flex-1 sm:basis-auto"
        />
      </div>
    </div>
  )
}
