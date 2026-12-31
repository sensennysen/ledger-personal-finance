import { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/contexts/AuthContext'
import { distinctDescriptions } from '@/lib/descriptionSuggestions'

export function useDescriptionSuggestions() {
  const { user } = useAuth()
  const [suggestions, setSuggestions] = useState<string[]>([])

  useEffect(() => {
    if (!user) return
    supabase
      .from('transactions')
      .select('description')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })
      .limit(500)
      .then(({ data }) => {
        if (data) setSuggestions(distinctDescriptions(data.map((row) => row.description)))
      })
  }, [user])

  return suggestions
}
