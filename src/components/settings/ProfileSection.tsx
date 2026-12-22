import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useAuth } from '@/contexts/AuthContext'
import { SettingsSection } from '@/components/settings/SettingsSection'
import { Button } from '@/components/ui/button'
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form'
import { FormError } from '@/components/ui/form-error'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { describeDataError, type FormErrorValue } from '@/lib/dataErrors'
import { supabase } from '@/lib/supabase'
import { CURRENCIES } from '@/types'

const profileSchema = z.object({
  full_name: z.string().min(1, 'Name is required').max(80),
  default_currency: z.string().min(1),
})

type ProfileValues = z.infer<typeof profileSchema>

const currencyLabel = (code: string | null) => {
  const currency = CURRENCIES.find((item) => item.code === code)
  return currency ? `${currency.code}, ${currency.name}` : code
}

export function ProfileSection() {
  const { user, profile, refreshProfile } = useAuth()
  const [saved, setSaved] = useState(false)
  const [error, setError] = useState<FormErrorValue>(null)
  const form = useForm<ProfileValues>({
    resolver: zodResolver(profileSchema),
    values: {
      full_name: profile?.full_name ?? '',
      default_currency: profile?.default_currency ?? 'USD',
    },
  })

  const onSave = async (values: ProfileValues) => {
    if (!user) return
    setError(null)
    const { error: failed } = await supabase.from('profiles').update(values).eq('id', user.id)
    if (failed) {
      setError(describeDataError(failed, { action: 'save', entity: 'profile' }))
      return
    }
    await refreshProfile()
    setSaved(true)
    setTimeout(() => setSaved(false), 2000)
  }

  return (
    <SettingsSection
      id="profile"
      note={
        <>
          {user?.app_metadata?.provider === 'google' ? 'Signed in with Google as ' : 'Signed in as '}
          <span className="break-words">{user?.email}</span>
        </>
      }
    >
      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSave)} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField
              control={form.control}
              name="full_name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Display name</FormLabel>
                  <FormControl><Input {...field} /></FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="default_currency"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Default currency</FormLabel>
                  <Select onValueChange={field.onChange} value={field.value}>
                    <FormControl>
                      <SelectTrigger><SelectValue>{(value: string | null) => currencyLabel(value)}</SelectValue></SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {CURRENCIES.map((currency) => (
                        <SelectItem key={currency.code} value={currency.code}>{currencyLabel(currency.code)}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </FormItem>
              )}
            />
          </div>
          <FormError error={error} className="mt-0 px-0" />
          <div className="flex items-center gap-3">
            <Button type="submit" disabled={form.formState.isSubmitting}>
              {form.formState.isSubmitting ? 'Saving…' : 'Save changes'}
            </Button>
            <span role="status" className="text-meta text-muted-foreground">{saved && 'Saved'}</span>
          </div>
        </form>
      </Form>
    </SettingsSection>
  )
}
