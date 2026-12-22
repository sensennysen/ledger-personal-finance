import { useState, useCallback, useEffect } from 'react'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/contexts/AuthContext'
import type { Category } from '@/types'
import { priorityChanges } from '@/lib/ruleOrder'
import { describeDataError, toResult, type DescribedError, type MutationResult } from '@/lib/dataErrors'

export interface TransactionRule {
  id: string
  user_id: string
  keyword: string
  category_id: string | null
  type_hint: 'income' | 'expense' | 'transfer' | null
  priority: number
  created_at: string
  // joined
  category?: Category
}

export function useTransactionRules(enabled = false) {
  const { user } = useAuth()
  const [rules, setRules] = useState<TransactionRule[]>([])
  const [loading, setLoading] = useState(enabled)
  const [failure, setFailure] = useState<DescribedError | null>(null)

  const fetchRules = useCallback(async () => {
    if (!user) {
      setRules([])
      setLoading(false)
      return
    }

    if (!enabled) {
      setLoading(false)
      return
    }

    setLoading(true)
    const { data, error } = await supabase
      .from('transaction_rules')
      .select('*, category:categories(id,name,icon,color,type,is_default,user_id,created_at,updated_at)')
      .eq('user_id', user.id)
      .order('priority', { ascending: false })
      .order('created_at', { ascending: true })
      .overrideTypes<TransactionRule[], { merge: false }>()
    if (error) {
      // A failed read keeps whatever was loaded and says so; it is not an empty rule list.
      setFailure(describeDataError(error, { action: 'load', entity: 'rule' }))
      setLoading(false)
      return
    }
    setFailure(null)
    setRules(data ?? [])
    setLoading(false)
  }, [enabled, user])

  useEffect(() => {
    if (!enabled) {
      queueMicrotask(() => {
        setLoading(false)
      })
      return
    }

    queueMicrotask(() => {
      void fetchRules()
    })
  }, [enabled, fetchRules])

  const createRule = useCallback(
    async (values: { keyword: string; category_id: string | null; type_hint: TransactionRule['type_hint']; priority?: number }): Promise<MutationResult> => {
      if (!user) return { error: 'Not authenticated' }
      const { error } = await supabase.from('transaction_rules').insert({
        user_id: user.id,
        keyword: values.keyword.trim().toLowerCase(),
        category_id: values.category_id,
        type_hint: values.type_hint,
        priority: values.priority ?? 0,
      })
      if (!error) await fetchRules()
      return toResult(error, { action: 'save', entity: 'rule' })
    },
    [user, fetchRules],
  )

  const updateRule = useCallback(
    async (id: string, values: Partial<Omit<TransactionRule, 'id' | 'user_id' | 'created_at' | 'category'>>): Promise<MutationResult> => {
      if (!user) return { error: 'Not authenticated' }
      const { error } = await supabase.from('transaction_rules').update(values).eq('id', id)
        .eq('user_id', user.id)
      if (!error) await fetchRules()
      return toResult(error, { action: 'save', entity: 'rule' })
    },
    [fetchRules, user],
  )

  /** Saves the list's order, top first; the rows move at once and go back if the save fails. */
  const updateRuleOrder = useCallback(
    async (ids: string[]): Promise<MutationResult> => {
      if (!user) return { error: 'Not authenticated' }
      const changes = priorityChanges(rules, ids)
      const next = new Map(changes.map(({ id, priority }) => [id, priority]))
      setRules([...rules]
        .map((rule) => ({ ...rule, priority: next.get(rule.id) ?? rule.priority }))
        .sort((a, b) => b.priority - a.priority))
      const results = await Promise.all(changes.map(({ id, priority }) =>
        supabase.from('transaction_rules').update({ priority }).eq('id', id).eq('user_id', user.id)))
      const error = results.find((result) => result.error)?.error ?? null
      if (error) await fetchRules()
      return toResult(error, { action: 'save', entity: 'rule' })
    },
    [fetchRules, rules, user],
  )

  const deleteRule = useCallback(
    async (id: string): Promise<MutationResult> => {
      if (!user) return { error: 'Not authenticated' }
      const { error } = await supabase.from('transaction_rules').delete().eq('id', id).eq('user_id', user.id)
      if (!error) setRules((prev) => prev.filter((r) => r.id !== id))
      return toResult(error, { action: 'delete', entity: 'rule' })
    },
    [user],
  )

  /** Given a description string, return the best matching rule (highest priority, first match). */
  const matchRule = useCallback(
    (description: string): TransactionRule | null => {
      if (!description) return null
      const lower = description.toLowerCase()
      const sorted = [...rules].sort((a, b) => b.priority - a.priority)
      return sorted.find((r) => lower.includes(r.keyword)) ?? null
    },
    [rules],
  )

  return { rules, loading, error: failure?.message ?? null, refetch: fetchRules, createRule, updateRule, updateRuleOrder, deleteRule, matchRule }
}
