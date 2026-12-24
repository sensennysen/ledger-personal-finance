import { useEffect } from 'react'
import { zodResolver } from '@hookform/resolvers/zod'
import { useForm, useWatch } from 'react-hook-form'
import { Button } from '@/components/ui/button'
import { ColorPicker } from '@/components/ui/color-picker'
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form'
import { IconPicker } from '@/components/ui/icon-picker'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'
import {
  CATEGORY_TYPE_LABELS, DEFAULT_CATEGORY_ICON, categorySchema, categoryTypesFor, type CategoryFormValues, type CategoryType,
} from '@/lib/categorySchema'
import { SWATCHES } from '@/lib/swatches'

/** The one form for adding and editing a category. */
export function CategoryForm({
  defaultValues,
  types = categoryTypesFor(),
  onSubmit,
  onClose,
}: {
  defaultValues?: Partial<CategoryFormValues>
  /** The types on offer; the first is the default. */
  types?: CategoryType[]
  onSubmit: (values: CategoryFormValues) => Promise<void>
  onClose: () => void
}) {
  const form = useForm<CategoryFormValues, unknown, CategoryFormValues>({
    resolver: zodResolver(categorySchema),
    defaultValues: {
      name: '',
      type: types[0],
      color: SWATCHES[0],
      icon: DEFAULT_CATEGORY_ICON,
      counts_as_salary: false,
      ...defaultValues,
    },
  })
  // Salary is income: an expense-only category can't count as salary (LED-236).
  const canCountAsSalary = useWatch({ control: form.control, name: 'type' }) !== 'expense'

  useEffect(() => {
    const currentIcon = form.getValues('icon')
    if (!currentIcon) {
      form.setValue('icon', DEFAULT_CATEGORY_ICON, { shouldDirty: false, shouldTouch: false })
    }
  }, [form])

  return (
    <Form {...form}>
      <form
        onSubmit={form.handleSubmit((values) => onSubmit({ ...values, counts_as_salary: canCountAsSalary && values.counts_as_salary }))}
        className="space-y-4"
      >
        <FormField
          control={form.control}
          name="name"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Category name</FormLabel>
              <FormControl><Input placeholder="e.g. Groceries" {...field} /></FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="type"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Type</FormLabel>
              <Select onValueChange={field.onChange} defaultValue={field.value}>
                <FormControl>
                  <SelectTrigger>
                    <SelectValue>
                      {CATEGORY_TYPE_LABELS[field.value]}
                    </SelectValue>
                  </SelectTrigger>
                </FormControl>
                <SelectContent>
                  {types.map((type) => <SelectItem key={type} value={type}>{CATEGORY_TYPE_LABELS[type]}</SelectItem>)}
                </SelectContent>
              </Select>
              <FormMessage />
            </FormItem>
          )}
        />
        {canCountAsSalary && (
          <FormField
            control={form.control}
            name="counts_as_salary"
            render={({ field }) => (
              <FormItem className="flex items-center justify-between gap-3 rounded-lg border p-3">
                <div className="space-y-0.5">
                  <FormLabel className="cursor-pointer">Counts as salary</FormLabel>
                  <p className="text-xs text-muted-foreground">13th month pay counts income in this category as basic salary.</p>
                </div>
                <FormControl>
                  <Switch checked={field.value} onCheckedChange={field.onChange} />
                </FormControl>
              </FormItem>
            )}
          />
        )}
        <FormField
          control={form.control}
          name="icon"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Icon</FormLabel>
              <FormControl>
                <IconPicker value={field.value} onValueChange={field.onChange} className="flex h-11 w-fit" />
              </FormControl>
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="color"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Color</FormLabel>
              <FormControl>
                <ColorPicker
                  value={field.value}
                  onChange={field.onChange}
                  palette={SWATCHES}
                />
              </FormControl>
            </FormItem>
          )}
        />
        <div className="flex gap-2 justify-end pt-2">
          <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
          <Button type="submit" disabled={form.formState.isSubmitting}>
            {form.formState.isSubmitting ? 'Saving…' : 'Save category'}
          </Button>
        </div>
      </form>
    </Form>
  )
}
