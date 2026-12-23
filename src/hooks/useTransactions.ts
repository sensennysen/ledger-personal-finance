import { useCallback } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/contexts/AuthContext'
import { drainQueue, editQueuedInsert, enqueue, enqueueMany, enqueueTransactionOnce, listQueue, pendingCount as queueSize, revisionFor } from '@/lib/offlineQueue'
import { splitPendingReceipt } from '@/lib/receiptJob'
import { notifySyncListeners } from '@/hooks/useNetworkStatus'
import { readCache, writeCache } from '@/lib/dataCache'
import { readAllPages } from '@/lib/pagedRead'
import { invalidateAfterWrite, useEntityQuery } from '@/hooks/useEntityQuery'
import { entityKey } from '@/lib/entityQuery'
import { buildSplitRpcLines, SPLIT_OFFLINE_MESSAGE, type SplitRpcLine } from '@/lib/splitState'
import { dueRecurringPosts, type RecurringRun } from '@/lib/recurringTransactions'
import { getLocalDateString } from '@/lib/utils'
import type { Transaction, Account, Category, Columns } from '@/types'
import {
  applyTxDelta,
  buildOptimisticTransaction,
  buildTransactionsCacheKey,
  forgetLegacyRecurringMap,
  limitTransactions,
  reverseTxDelta,
  transactionNeedsReview,
  txMatchesFilters,
  type TransactionFilters,
  type TransactionUpsertValues,
  withTransactionDefaults,
} from '@/hooks/useTransactions.helpers'
import { toResult, type MutationResult } from '@/lib/dataErrors'
import { eitherAccountFilter } from '@/lib/accountFilter'
import { isQuickLogSource, QUICK_LOG_SOURCES } from '@/lib/quickLog'

// ---------- hook ----------

const NO_TRANSACTIONS: Transaction[] = []

export type { RecurringRun }

/** What a generated card payment hands back so the statement steps can run (LED-190). */

export interface UseTransactionsOptions {
  /**
   * When false the hook reads nothing and returns an empty list — for callers
   * whose filter isn't known yet (Budgets before a budget is picked). A missing
   * filter still means "no filter", so a placeholder id is never needed.
   */
  enabled?: boolean
}

export function useTransactions(filters: TransactionFilters = {}, { enabled = true }: UseTransactionsOptions = {}) {
  const { user } = useAuth()
  const queryClient = useQueryClient()

  const buildCacheKey = useCallback(
    () =>
      buildTransactionsCacheKey(user!.id, {
        accountId: filters.accountId,
        categoryId: filters.categoryId,
        type: filters.type,
        startDate: filters.startDate,
        endDate: filters.endDate,
        limit: filters.limit,
        needsReview: filters.needsReview,
      }),
    [user, filters.accountId, filters.categoryId, filters.type, filters.startDate, filters.endDate, filters.limit, filters.needsReview]
  )

  // Keyed by every filter, so rows, loading and errors always belong to the filters on screen: a slow
  // read for filters already left lands under its own key and never here (LED-304). AppLayout, the
  // page, palette hooks and dashboard cards mounting with the same filters share one read (LED-166).
  const { data, loading, error, errorDetail, offline, refetch: fetch, queryKey } = useEntityQuery<Transaction[]>({
    entity: 'transactions',
    offlineLabel: 'these transactions',
    params: {
      accountId: filters.accountId,
      categoryId: filters.categoryId,
      type: filters.type,
      startDate: filters.startDate,
      endDate: filters.endDate,
      limit: filters.limit,
      needsReview: filters.needsReview || undefined,
    },
    cacheKey: (userId) => buildTransactionsCacheKey(userId, filters),
    cachedFallback: filters.needsReview ? (userId) => {
      const rows = readCache<Transaction[]>(buildTransactionsCacheKey(userId, {}))
      return rows ? limitTransactions(rows.filter((row) => txMatchesFilters(row, filters)), filters.limit) : undefined
    } : undefined,
    enabled,
    read: async (userId, retry, signal) => {
      const buildQuery = () => {
        let query = supabase
          .from('transactions')
          .select(`
            *,
            account:accounts!transactions_account_id_fkey(id, name, color, currency),
            to_account:accounts!transactions_to_account_id_fkey(id, name, color, currency, type),
            category:categories(id, name, color, icon),
            subcategory:subcategories(id, name)
          `)
          .eq('user_id', userId)
          .order('date', { ascending: false })
          .order('created_at', { ascending: false })
          .order('id', { ascending: false })

        if (filters.accountId) query = query.or(eitherAccountFilter(filters.accountId))
        if (filters.categoryId) query = query.eq('category_id', filters.categoryId)
        if (filters.type) query = query.eq('type', filters.type)
        if (filters.startDate) query = query.gte('date', filters.startDate)
        if (filters.endDate) query = query.lte('date', filters.endDate)
        if (filters.needsReview) query = query.in('entry_source', QUICK_LOG_SOURCES).is('reviewed_at', null)
        return query.abortSignal(signal)
      }

      // An explicit limit is one request; otherwise page past PostgREST's 1,000-row cap. Leaving
      // these filters cancels the read, and paging stops at the next page.
      if (filters.limit) {
        const { data, error } = await buildQuery().limit(filters.limit).retry(retry).overrideTypes<Transaction[], { merge: false }>()
        return { data: data ?? [], error }
      }
      const { rows, error } = await readAllPages<Transaction>((from, to) => buildQuery().range(from, to).retry(retry).overrideTypes<Transaction[], { merge: false }>(), 1000, () => signal.aborted)
      return { data: rows, error }
    },
  })
  // Disabled, the key would be the unfiltered list's: never show it here.
  const transactions = enabled ? data ?? NO_TRANSACTIONS : NO_TRANSACTIONS

  // Every mounted instance with these filters shares this entry, so the queued row shows on Home
  // beside the layout's add form too (LED-145). The device copy keeps it across a reload.
  const updateTransactionCache = useCallback((next: Transaction[]) => {
    queryClient.setQueryData(queryKey, next)
    writeCache(buildCacheKey(), next)
  }, [buildCacheKey, queryClient, queryKey])

  const updateQuickLogCaches = useCallback((id: string, transaction?: Transaction) => {
    if (!user) return
    const allKey = buildTransactionsCacheKey(user.id, {})
    const reviewKey = buildTransactionsCacheKey(user.id, { needsReview: true })
    const all = readCache<Transaction[]>(allKey)
    const review = readCache<Transaction[]>(reviewKey) ?? all?.filter(transactionNeedsReview)
    const reconcile = (rows: Transaction[], row: Transaction | undefined) => {
      if (!row) return rows.filter((existing) => existing.id !== id)
      return rows.some((existing) => existing.id === id)
        ? rows.map((existing) => existing.id === id ? row : existing)
        : [row, ...rows]
    }
    if (all) {
      const updated = reconcile(all, transaction)
      writeCache(allKey, updated)
      queryClient.setQueryData(entityKey(user.id, 'transactions', {}), updated)
    }
    if (review) {
      const updated = reconcile(review, transaction && transactionNeedsReview(transaction) ? transaction : undefined)
      writeCache(reviewKey, updated)
      queryClient.setQueryData(entityKey(user.id, 'transactions', { needsReview: true }), updated)
    }
  }, [queryClient, user])

  // ---------- helpers for optimistic account updates ----------

  const optimisticAccountDelta = useCallback((applyFn: (accounts: Account[]) => Account[]) => {
    if (!user) return
    // Both account reads (pickers, and the export's archived ones) move with the balance.
    for (const suffix of ['', ':all']) {
      const accountCacheKey = `${user.id}:accounts${suffix}`
      const cached = readCache<Account[]>(accountCacheKey)
      if (!cached) continue
      const updated = applyFn(cached)
      writeCache(accountCacheKey, updated)
      queryClient.setQueryData(entityKey(user.id, 'accounts', { includeArchived: suffix === ':all' }), updated)
    }
  }, [user, queryClient])

  // `id` is chosen here, not by the database, so a queued create keeps one identity: a later edit of
  // it finds the queued insert (LED-193) and a card payment's statement can name the row it came from.
  const insertItem = useCallback((values: TransactionUpsertValues, userId: string, id?: string) => ({
    table: 'transactions',
    operation: 'insert' as const,
    payload: { ...(id ? { id } : {}), ...withTransactionDefaults(values), user_id: userId },
    userId,
  }), [])

  // A receipt whose upload failed while saving online follows the row as a queued edit, made
  // against the revision just saved, and uploads when it can (LED-300).
  const queueReceipt = useCallback(async (row: { id: string; updated_at: string }, marker: string, label?: string) => {
    if (!user) return
    const { error } = await enqueue({
      table: 'transactions',
      operation: 'update',
      payload: { receipt_url: marker },
      rowId: row.id,
      baseRevision: row.updated_at,
      userId: user.id,
      label,
    })
    if (error) {
      // The row is saved; only its receipt could not be kept for a later upload.
      console.error('The transaction was saved without its receipt:', error)
      return
    }
    void drainQueue().then(() => notifySyncListeners(), () => {})
  }, [user])

  // ---------- mutations ----------

  const createTransaction = async (values: TransactionUpsertValues, submissionId?: string): Promise<MutationResult & { queued?: boolean; id?: string }> => {
    if (!user) return { error: 'Not authenticated' }
    const userId = user.id
    const queueCreate = async (optimisticBalance: boolean) => {
      const now = new Date().toISOString()
      const queuedId = submissionId ?? crypto.randomUUID()
      const item = insertItem(values, userId, queuedId)
      const result = submissionId ? await enqueueTransactionOnce(item, queuedId) : { ...await enqueue(item), added: true }
      if (result.error) return { error: result.error }
      if (!result.added || !optimisticBalance) {
        if (result.added && navigator.onLine) void drainQueue().then(() => notifySyncListeners(), () => {})
        return { error: null, queued: true, id: queuedId }
      }
      const cachedAccounts = readCache<Account[]>(`${userId}:accounts`) ?? []
      const cachedCategories = readCache<Category[]>(`${userId}:categories`) ?? []
      const optimistic: Transaction = {
        ...buildOptimisticTransaction({
          values,
          userId,
          now,
          id: queuedId,
          accounts: cachedAccounts,
          categories: cachedCategories,
        }),
        queued: true,
      }

      if (txMatchesFilters(optimistic, filters)) {
        const current = queryClient.getQueryData<Transaction[]>(queryKey) ?? transactions
        updateTransactionCache(limitTransactions([optimistic, ...current], filters.limit))
      }
      if (isQuickLogSource(optimistic.entry_source)) updateQuickLogCaches(queuedId, optimistic)
      optimisticAccountDelta((accounts) => applyTxDelta(accounts, values))
      return { error: null, queued: true, id: queuedId }
    }
    if (!navigator.onLine) return queueCreate(true)
    const { values: saved, marker } = splitPendingReceipt(values)
    const { data, error, status } = await supabase
      .from('transactions')
      .insert({ ...withTransactionDefaults(saved), user_id: userId, ...(submissionId ? { id: submissionId } : {}) })
      .select('id, updated_at')
      .single()
    if (submissionId && error?.code === '23505') {
      const existing = await supabase.from('transactions').select('id')
        .eq('id', submissionId).eq('user_id', userId).eq('entry_source', values.entry_source ?? 'ai_phrase').maybeSingle()
      if (existing.data) {
        await invalidateAfterWrite('transactions')
        return { error: null, id: submissionId }
      }
      if (existing.error && existing.status === 0) return queueCreate(false)
    }
    if (submissionId && error && [0, 502, 503, 504].includes(status)) return queueCreate(false)
    if (!error && data && marker) await queueReceipt(data, marker, values.description)
    if (!error) {
      await invalidateAfterWrite('transactions')
    }
    return { ...toResult(error, { action: 'save', entity: 'transaction' }), id: data?.id }
  }

  const updateTransaction = async (id: string, values: Partial<Columns<'transactions', Transaction>>): Promise<MutationResult & { queued?: boolean }> => {
    if (!user) return { error: 'Not authenticated' }
    const queuedCreate = listQueue().some((item) => item.userId === user.id && item.table === 'transactions'
      && item.operation === 'insert' && item.payload.id === id)
    if (!navigator.onLine || queuedCreate) {
      const existing = transactions.find((t) => t.id === id)
      // A row that is still only a queued create is fixed in the queue; an update would target a
      // row the database has not seen (LED-193). Stored before it is shown (LED-303).
      const queuedEdit = await editQueuedInsert(id, values as Record<string, unknown>)
      if (queuedEdit.error) return { error: queuedEdit.error }
      if (!queuedEdit.edited) {
        const { error } = await enqueue({
          table: 'transactions',
          operation: 'update',
          payload: values as Record<string, unknown>,
          rowId: id,
          baseRevision: revisionFor('transactions', existing),
          userId: user.id,
          // The edit may not touch description (e.g. a category-only change), so
          // the queue sheet title still has a name to show (LED-160).
          label: existing?.description,
        })
        if (error) return { error }
      }
      if (existing) {
        // updated_at stays the server's: it is the revision the queued change is made against (LED-297).
        const merged: Transaction = { ...existing, ...values, queued: true }
        updateTransactionCache(transactions.map((t) => (t.id === id ? merged : t)).filter((row) => txMatchesFilters(row, filters)))
        if (isQuickLogSource(existing.entry_source)) updateQuickLogCaches(id, merged)

        // Reverse old effect, apply new effect
        optimisticAccountDelta((accounts) =>
          applyTxDelta(reverseTxDelta(accounts, existing), merged)
        )
      }
      return { error: null, queued: true }
    }
    const { values: saved, marker } = splitPendingReceipt(values)
    const { data, error } = await supabase
      .from('transactions')
      .update(saved)
      .eq('id', id)
      .eq('user_id', user.id)
      .select('id, updated_at')
      .maybeSingle()
    if (!error && data && marker) await queueReceipt(data, marker, values.description ?? transactions.find((t) => t.id === id)?.description)
    if (!error && !data && values.reviewed_at) return { error: 'This transaction is no longer available.' }
    if (!error) {
      await invalidateAfterWrite('transactions')
    }
    return toResult(error, { action: 'save', entity: 'transaction' })
  }

  // useCallback (stable across a scroll/window-growth render) so a memoised
  // TransactionRow's onDelete prop doesn't change identity every render.
  const deleteTransaction = useCallback(async (id: string): Promise<MutationResult & { queued?: boolean }> => {
    if (!user) return { error: 'Not authenticated' }
    const queuedCreate = listQueue().some((item) => item.userId === user.id && item.table === 'transactions'
      && item.operation === 'insert' && item.payload.id === id)
    if (!navigator.onLine || queuedCreate) {
      const current = queryClient.getQueryData<Transaction[]>(queryKey) ?? transactions
      const existing = current.find((t) => t.id === id)
      const { error } = await enqueue({
        table: 'transactions',
        operation: 'delete',
        payload: {},
        rowId: id,
        baseRevision: revisionFor('transactions', existing),
        userId: user.id,
        // A delete's payload carries nothing to title the queue sheet with (LED-160).
        label: existing?.description,
      })
      if (error) return { error }
      if (existing) {
        updateTransactionCache(current.filter((t) => t.id !== id))
        if (isQuickLogSource(existing.entry_source)) updateQuickLogCaches(id)
        optimisticAccountDelta((accounts) => reverseTxDelta(accounts, existing))
      }
      if (navigator.onLine) void drainQueue().then(() => notifySyncListeners(), () => {})
      return { error: null, queued: true }
    }
    const { error } = await supabase.from('transactions').delete().eq('id', id).eq('user_id', user.id)
    if (!error) {
      await invalidateAfterWrite('transactions')
    }
    return toResult(error, { action: 'delete', entity: 'transaction' })
  }, [user, queryClient, queryKey, transactions, updateTransactionCache, updateQuickLogCaches, optimisticAccountDelta])

  /** Splits one transaction into lines in a single database call: every line is written and the original removed, or nothing changes. */
  const splitTransaction = async (id: string, splits: SplitRpcLine[]): Promise<MutationResult> => {
    if (!user) return { error: 'Not authenticated' }
    if (!navigator.onLine) return { error: SPLIT_OFFLINE_MESSAGE }
    const { error } = await supabase.rpc('split_transaction', { original_id: id, lines: buildSplitRpcLines(splits) })
    if (!error) {
      await invalidateAfterWrite('transactions')
    }
    return toResult(error, { action: 'save', entity: 'transaction' })
  }

  const bulkDeleteTransactions = async (ids: string[]): Promise<MutationResult & { queued?: boolean }> => {
    if (!user) return { error: 'Not authenticated' }
    if (!navigator.onLine) {
      const toDelete = transactions.filter((t) => ids.includes(t.id))
      // One write for the selection: all of it is stored, or none of it is shown (LED-303).
      const { error } = await enqueueMany(toDelete.map((tx) => (
        { table: 'transactions', operation: 'delete' as const, payload: {}, rowId: tx.id, baseRevision: revisionFor('transactions', tx), userId: user.id, label: tx.description }
      )))
      if (error) return { error }
      updateTransactionCache(transactions.filter((t) => !ids.includes(t.id)))
      toDelete.forEach((tx) => {
        optimisticAccountDelta((accounts) => reverseTxDelta(accounts, tx))
      })
      return { error: null, queued: true }
    }
    const { error } = await supabase
      .from('transactions')
      .delete()
      .in('id', ids)
      .eq('user_id', user.id)
    if (!error) {
      await invalidateAfterWrite('transactions')
    }
    return toResult(error, { action: 'delete' })
  }

  const bulkUpdateCategory = async (ids: string[], categoryId: string | null): Promise<MutationResult & { queued?: boolean }> => {
    if (!user) return { error: 'Not authenticated' }
    if (!navigator.onLine) {
      const { error } = await enqueueMany(ids.map((id) => {
        const existing = transactions.find((t) => t.id === id)
        return {
          table: 'transactions',
          operation: 'update' as const,
          // A subcategory belongs to one category, so a new category clears it (LED-315).
          payload: { category_id: categoryId, subcategory_id: null },
          rowId: id,
          baseRevision: revisionFor('transactions', existing),
          userId: user.id,
          // A category-only change doesn't touch description (LED-160).
          label: existing?.description,
        }
      }))
      if (error) return { error }
      updateTransactionCache(transactions.map((t) =>
        ids.includes(t.id)
          ? { ...t, category_id: categoryId, subcategory_id: null, queued: true }
          : t
      ))
      return { error: null, queued: true }
    }
    const { error } = await supabase
      .from('transactions')
      .update({ category_id: categoryId, subcategory_id: null })
      .in('id', ids)
      .eq('user_id', user.id)
    if (!error) await invalidateAfterWrite('transactions')
    return toResult(error, { action: 'save' })
  }

  /**
   * Saves an import in one insert. The database records each transfer into a credit card as a
   * payment in the same insert (LED-270, LED-296), so the card views are asked to re-read when the
   * import held one. A queued import gets them when it drains.
   */
  const bulkCreateTransactions = async (
    rows: TransactionUpsertValues[],
  ): Promise<MutationResult & { imported: number }> => {
    if (!user) return { error: 'Not authenticated', imported: 0 }
    if (!navigator.onLine) {
      const now = new Date().toISOString()
      // One id per row, shared by the optimistic row and the queued insert, so an edit or delete
      // before sync targets the row the database will hold, and a replay is recognised (LED-298).
      const ids = rows.map(() => crypto.randomUUID())
      const optimistics = rows.map((values, index) => ({
        ...buildOptimisticTransaction({ values, userId: user.id, now, id: ids[index] }),
        queued: true,
      }))
      // One queue write for the whole import: all of it is stored, or none of it is shown
      // (LED-303). Then one list update and one balance pass, so one cache write and one notice
      // each, however many rows (LED-318).
      const { error } = await enqueueMany(rows.map((values, index) => insertItem(values, user.id, ids[index])))
      if (error) return { error, imported: 0 }
      const filtered = optimistics.filter((tx) => txMatchesFilters(tx, filters))
      if (filtered.length) {
        updateTransactionCache(limitTransactions([...filtered, ...transactions], filters.limit))
      }
      optimisticAccountDelta((accounts) => rows.reduce((next, values) => applyTxDelta(next, values), accounts))
      return { error: null, imported: rows.length }
    }
    const { error } = await supabase
      .from('transactions')
      .insert(rows.map((row) => ({ ...withTransactionDefaults(row), user_id: user.id })))
    // An imported transfer into a card is a payment the database recorded with it; invalidating
    // transactions re-reads balances and the card views as well (LED-306).
    if (!error) await invalidateAfterWrite('transactions')
    return { ...toResult(error, { action: 'save' }), imported: error ? 0 : rows.length }
  }

  /**
   * Posts every recurring row that has come due. The database decides whether a row's next
   * occurrence is already posted (LED-232), so another browser or device never posts it twice.
   * A posted transfer into a credit card is recorded as a payment by the database in the same
   * insert (LED-190, LED-296); invalidating transactions re-reads the card views (LED-306).
   */
  const generateDueRecurring = useCallback(async (): Promise<RecurringRun> => {
    if (!user || !navigator.onLine) return { posted: 0, failed: 0 }
    forgetLegacyRecurringMap()
    const today = getLocalDateString()
    const { rows: allRecurring, error: recurringError } = await readAllPages<Transaction>((from, to) =>
      supabase
        .from('transactions')
        .select('*')
        .eq('user_id', user.id)
        .eq('is_recurring', true)
        .eq('recurrence_next_posted', false)
        .order('date', { ascending: false })
        .order('id', { ascending: false })
        .range(from, to)
        .overrideTypes<Transaction[]>(),
    )
    // A failed read means nothing is known to be due, and a partial list would skip series.
    // Say so: the caller reports it rather than treating it as "nothing due".
    if (recurringError) return { posted: 0, failed: 0, readFailed: true }

    let posted = 0
    let failed = 0
    for (const { source: tx, date: nextDate } of dueRecurringPosts(allRecurring, today)) {
      const { data: insertedId, error } = await supabase.rpc('post_recurring_transaction', {
        p_source: tx.id,
        p_date: nextDate,
      })
      if (error) {
        failed++
        continue
      }
      // null: already posted, by this or another device.
      if (typeof insertedId !== 'string') continue
      posted++
    }
    if (posted > 0) await invalidateAfterWrite('transactions')
    return { posted, failed }
  }, [user])

  return {
    transactions,
    loading,
    error,
    errorDetail,
    /** Offline with no copy of these rows here; a page with its own error sentence says so (LED-307). */
    offline,
    refetch: fetch,
    createTransaction,
    updateTransaction,
    deleteTransaction,
    splitTransaction,
    bulkDeleteTransactions,
    bulkUpdateCategory,
    bulkCreateTransactions,
    generateDueRecurring,
    pendingSync: queueSize(),
  }
}
