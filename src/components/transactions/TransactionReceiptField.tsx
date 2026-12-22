import { ImagePlus, X } from 'lucide-react'
import { PENDING_RECEIPT_PREFIX } from '@/lib/receiptStore'
import { FormError } from '@/components/ui/form-error'
import type { FormErrorValue } from '@/lib/dataErrors'

interface TransactionReceiptFieldProps {
  fileInputRef: React.RefObject<HTMLInputElement | null>
  previewUrl: string | null
  uploadError: FormErrorValue
  receiptReference?: string | null
  hasReceipt: (receiptUrl?: string | null) => boolean
  handleFileChange: (event: React.ChangeEvent<HTMLInputElement>) => void
  clearReceipt: () => void
  onReceiptRemove: () => void
}

export function TransactionReceiptField({
  fileInputRef,
  previewUrl,
  uploadError,
  receiptReference,
  hasReceipt,
  handleFileChange,
  clearReceipt,
  onReceiptRemove,
}: TransactionReceiptFieldProps) {
  return (
    <div className="space-y-2">
      <p className="text-sm font-medium leading-none">Receipt</p>
      <input
        id="receipt-file-input"
        ref={fileInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/gif"
        aria-label="Attach receipt image"
        className="sr-only"
        onChange={handleFileChange}
      />
      {hasReceipt(receiptReference) ? (
        <div className="relative w-full overflow-hidden rounded-md border border-border bg-muted">
          {previewUrl ? (
            <img src={previewUrl} alt="Receipt preview" className="max-h-48 w-full object-contain" />
          ) : (
            <div className="flex items-center gap-2 px-4 py-5 text-sm text-muted-foreground">
              <ImagePlus className="size-4 shrink-0" />
              {receiptReference?.startsWith(PENDING_RECEIPT_PREFIX) ? 'Uploads when you are back online' : 'Receipt attached'}
            </div>
          )}
          <button
            type="button"
            onClick={() => {
              clearReceipt()
              onReceiptRemove()
            }}
            aria-label="Remove receipt"
            className="absolute top-2 right-2 flex size-7 items-center justify-center rounded-sm border border-border bg-card hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring focus-visible:outline-none"
          >
            <X className="size-4" />
          </button>
        </div>
      ) : (
        <label
          htmlFor="receipt-file-input"
          className="flex w-full cursor-pointer items-center gap-2 rounded-md border border-dashed border-input px-3 py-3 text-sm text-muted-foreground transition-colors hover:border-foreground/40 hover:text-foreground"
        >
          <ImagePlus className="size-4 shrink-0" />
          Attach an image, up to 5 MB
        </label>
      )}
      <FormError error={uploadError} className="text-xs px-0 mt-0" />
    </div>
  )
}
