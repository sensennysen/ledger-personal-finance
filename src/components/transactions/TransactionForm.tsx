import { CategoryLabel } from '@/components/ui/category-icon'
import { startTransition, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { ChevronDown, Loader2, Plus, X } from 'lucide-react'
import { useAccounts } from '@/hooks/useAccounts'
import { useCategories } from '@/hooks/useCategories'
import { useDescriptionSuggestions } from '@/hooks/useDescriptionSuggestions'
import { useReceiptAttachment } from '@/hooks/useReceiptAttachment'
import { useSavingsGoals } from '@/hooks/useSavingsGoals'
import { useSubcategories } from '@/hooks/useSubcategories'
import { useTransactionRules } from '@/hooks/useTransactionRules'
import {
  buildTransactionSchema,
  type TransactionFormInput,
  type TransactionFormValues,
} from '@/components/transactions/transactionFormSchema'
import { AddCategoryDialog } from '@/components/categories/AddCategoryDialog'
import { TransactionDescriptionField } from '@/components/transactions/TransactionDescriptionField'
import { AccountCombobox } from '@/components/transactions/AccountCombobox'
import { LoanPicker } from '@/components/transactions/LoanPicker'
import { RepaymentAssist } from '@/components/transactions/RepaymentAssist'
import { StatsBand } from '@/components/transactions/StatsBand'
import { KindSwitch } from '@/components/transactions/KindSwitch'
import { BudgetLeftNote } from '@/components/transactions/BudgetLeftNote'
import type { TransactionKind } from '@/components/transactions/transactionKinds'
import { TransactionTagsField } from '@/components/transactions/TransactionTagsField'
import { TransactionGoalField } from '@/components/transactions/TransactionGoalField'
import { TransactionEndDateField, TransactionRepeatsField } from '@/components/transactions/TransactionRecurringFields'
import { TransactionReceiptField } from '@/components/transactions/TransactionReceiptField'
import { DEFAULT_CURRENCY, UNCATEGORIZED_VALUE } from '@/constants/accounts'
import { ACCOUNT_TYPE_LABELS, CURRENCIES, type Account, type AccountType } from '@/types'
import { useAuth } from '@/contexts/AuthContext'
import { readCache } from '@/lib/dataCache'
import { pickerGroupOrder, pickOfflineDefaultAccount } from '@/lib/accountDefault'
import { amountInputText } from '@/lib/entryAmount'
import { cn, formatCurrency, formatNumber, getCurrencySymbol, getLocalDateString } from '@/lib/utils'
import { destinationAmountFor, needsAmountReceived, paySourceAmounts } from '@/lib/transferCredit'
import { amountInCurrency, ratesAsOfLabel } from '@/lib/exchangeRates'
import { useOptionalExchangeRates } from '@/contexts/exchangeRatesState'
import { getLoanAmountOwed, loansOwed } from '@/lib/loans'
import { canChangeSavedKind, resolveEditTarget } from '@/lib/editTarget'
import { applyKindChange } from '@/lib/transactionKindChange'
import { hasLoanPickerStep, resolveInitialLoanId } from '@/lib/loanPicker'
import { exceedsOutstanding } from '@/lib/loanRepayment'
import {
  cardPaymentTransfer,
  defaultCardPaymentDescription,
  defaultPaymentSource,
  getCardDateInfo,
  getCardPaymentPresets,
  getCardPaymentSummary,
  isAutoCardPaymentDescription,
  resolveInitialCardId,
} from '@/lib/cardPayment'
import { Button } from '@/components/ui/button'
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form'
import { AmountInput } from '@/components/ui/amount-input'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectSeparator, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'

/** Not a category: choosing it opens the form for a new one. */
const NEW_CATEGORY_VALUE = '__new_category__'

export type { TransactionFormValues } from '@/components/transactions/transactionFormSchema'

const percent = (value: number) => formatNumber(value, { minimumFractionDigits: 1, maximumFractionDigits: 1 })

interface TransactionFormProps {
  defaultValues?: Partial<TransactionFormInput>
  onSubmit: (values: TransactionFormValues) => Promise<void>
  onClose: () => void
  lockedAccountId?: string
  lockedLoanAccountId?: string
  lockedCardAccountId?: string
  submitLabel?: string
  entryKind?: TransactionKind
  /** A category rule can say what kind an entry is; the dialog's switch has to follow it. */
  onKindChange?: (kind: TransactionKind) => void
  quickLogReview?: { destinationCurrency: string | null }
  /** True when editing a saved transaction rather than creating one. */
  isEditing?: boolean
}

export function TransactionForm({
  defaultValues,
  onSubmit,
  onClose,
  lockedAccountId,
  lockedLoanAccountId,
  lockedCardAccountId,
  submitLabel,
  entryKind,
  onKindChange,
  quickLogReview,
  isEditing = false,
}: TransactionFormProps) {
  const { user, profile } = useAuth()
  const { accounts } = useAccounts()
  const { categories } = useCategories()
  const { goals } = useSavingsGoals()
  const { matchRule } = useTransactionRules()
  const rateTable = useOptionalExchangeRates()?.table ?? null
  const descriptionSuggestions = useDescriptionSuggestions()
  const today = getLocalDateString()

  const [showSuggestions, setShowSuggestions] = useState(false)
  const [tagInput, setTagInput] = useState('')
  const [addingCategory, setAddingCategory] = useState(false)
  const categoryTrigger = useRef<HTMLButtonElement>(null)
  const [autoCatCategoryId, setAutoCatCategoryId] = useState<string | null>(null)
  // Open when the entry already has something in there, so nothing saved is hidden.
  const [showMoreDetails, setShowMoreDetails] = useState(
    () => !!(defaultValues?.notes?.trim() || defaultValues?.tags?.length || defaultValues?.goal_id || defaultValues?.receipt_url),
  )
  // With 2+ loans the repayment form opens on the loan picker; a loan already supplied by the caller skips it.
  const [loanChosen, setLoanChosen] = useState(Boolean(defaultValues?.to_account_id))
  const [returnedToPicker, setReturnedToPicker] = useState(false)

  // An edited expense with a target is a payment against a liability; the target's type says which.
  // If the target is not in the loaded list (still loading, archived, filtered out) we do not
  // guess: the form falls back to a plain expense and keeps to_account_id untouched.
  const editTarget = resolveEditTarget(
    isEditing && defaultValues?.type === 'expense' ? defaultValues.to_account_id : null,
    accounts,
  )
  const isCardPayment = entryKind === 'card-payment' || Boolean(lockedCardAccountId) || editTarget === 'card'

  // Offline, the hook's own list fills a tick after the first render, so the form would open on
  // "Select account". Read the cached list once instead and open on the first account the picker
  // shows (LED-197). Online is untouched: the account stays for the user to choose.
  const [offlineDefault] = useState<Account | null>(() => {
    if (navigator.onLine || !user) return null
    return pickOfflineDefaultAccount(
      readCache<Account[]>(`${user.id}:accounts`),
      pickerGroupOrder(profile?.account_group_order, Object.keys(ACCOUNT_TYPE_LABELS) as AccountType[]),
    )
  })

  const form = useForm<TransactionFormInput, unknown, TransactionFormValues>({
    // A card payment has no category (LED-146); every other kind keeps the full rules.
    // A transfer into an account in another currency must say what arrived (LED-185).
    resolver: (values, context, options) =>
      zodResolver(
        buildTransactionSchema({
          destinationNeedsCategory: !isCardPayment,
          accountCurrency: (id) => accounts.find((account) => account.id === id)?.currency,
        }),
      )(values, context, options),
    defaultValues: {
      type: entryKind && entryKind !== 'loan-repayment' && entryKind !== 'card-payment' ? entryKind : 'expense',
      account_id: lockedAccountId ?? offlineDefault?.id ?? accounts[0]?.id ?? '',
      to_account_id: lockedLoanAccountId ?? lockedCardAccountId ?? null,
      category_id: null,
      subcategory_id: null,
      amount: 0,
      currency:
        accounts.find((account) => account.id === lockedAccountId)?.currency ??
        offlineDefault?.currency ??
        accounts[0]?.currency ??
        DEFAULT_CURRENCY,
      exchange_rate: 1,
      destination_amount: null,
      description: '',
      notes: null,
      date: today,
      transfer_fee: null,
      is_recurring: false,
      recurrence_interval: null,
      recurrence_end_date: null,
      receipt_url: null,
      tags: [],
      goal_id: null,
      ...defaultValues,
    },
  })

  const reviewForm = useRef<HTMLFormElement>(null)
  const reviewingQuickLog = Boolean(quickLogReview)
  useEffect(() => {
    if (!reviewingQuickLog) return
    const values = form.getValues()
    const field = !values.account_id ? '[data-quick-log-account] button'
      : values.type === 'transfer' && !values.to_account_id ? '[data-quick-log-destination] button'
      : !values.amount ? 'input[name="amount"]'
      : !values.date ? 'input[name="date"]'
      : 'input[name="amount"]'
    reviewForm.current?.querySelector<HTMLElement>(field)?.focus()
  }, [reviewingQuickLog, form])

  // Change kind swaps entryKind while the dialog stays open (LED-111). The step
  // state below belongs to the old kind, so it resets during render; the values
  // keep what every kind shares and lose what no longer applies.
  const [seenEntryKind, setSeenEntryKind] = useState(entryKind)
  if (seenEntryKind !== entryKind) {
    setSeenEntryKind(entryKind)
    setLoanChosen(false)
    setReturnedToPicker(false)
    setAutoCatCategoryId(null)
  }
  const previousEntryKind = useRef(entryKind)
  useEffect(() => {
    if (previousEntryKind.current === entryKind) return
    previousEntryKind.current = entryKind
    if (!entryKind || isEditing) return
    form.reset(applyKindChange(form.getValues(), entryKind))
  }, [entryKind, form, isEditing])

  const receiptReference = useWatch({ control: form.control, name: 'receipt_url' })
  const type = useWatch({ control: form.control, name: 'type' })
  const isRecurring = useWatch({ control: form.control, name: 'is_recurring' })
  const selectedAccount = useWatch({ control: form.control, name: 'account_id' })
  const selectedLoanId = useWatch({ control: form.control, name: 'to_account_id' })
  const selectedCategoryId = useWatch({ control: form.control, name: 'category_id' })
  const description = useWatch({ control: form.control, name: 'description' })
  const tags = useWatch({ control: form.control, name: 'tags' }) ?? []
  const selectedSubcategoryId = useWatch({ control: form.control, name: 'subcategory_id' })
  const dateValue = useWatch({ control: form.control, name: 'date' })
  const amountValue = useWatch({ control: form.control, name: 'amount' })
  const currencyValue = useWatch({ control: form.control, name: 'currency' })
  const destinationValue = useWatch({ control: form.control, name: 'destination_amount' })
  // A transfer, card payment or loan repayment into an account in another currency carries the amount
  // that arrived (LED-185, LED-269).
  const toAccountCurrency = accounts.find((account) => account.id === selectedLoanId)?.currency
  const crossCurrency = needsAmountReceived({ type, currency: currencyValue, to_account_id: selectedLoanId }, toAccountCurrency)
  const suggestedDestination = useMemo(() => {
    if (quickLogReview || !crossCurrency || !toAccountCurrency) return null
    const amount = Number(amountValue)
    if (!Number.isFinite(amount) || amount <= 0) return null
    const converted = amountInCurrency({ amount, currency: currencyValue, exchange_rate: null }, toAccountCurrency, rateTable)
    return converted === null ? null : Math.round(converted * 100) / 100
  }, [amountValue, crossCurrency, currencyValue, quickLogReview, rateTable, toAccountCurrency])
  // The suggestion follows the amount until the user types their own figure; a saved one is theirs already.
  const [destinationTyped, setDestinationTyped] = useState(Boolean(defaultValues?.destination_amount))
  useEffect(() => {
    if (destinationTyped) return
    form.setValue('destination_amount', suggestedDestination)
  }, [destinationTyped, form, suggestedDestination])
  // The amount a card or loan preset filled, in the target's currency, until the user types an amount of
  // their own; a Pay from switch keeps it as what the target receives (LED-293). `sentTyped`: the amount
  // sent is the user's figure, so a preset no longer replaces it. A new entry opened with an amount (Pay now,
  // Make payment) starts from the bill's amount, which is in the target's currency like a preset.
  const [presetReceived, setPresetReceived] = useState<number | null>(
    !isEditing && !quickLogReview && Number(defaultValues?.amount) > 0 && !defaultValues?.destination_amount ? Number(defaultValues?.amount) : null,
  )
  const [sentTyped, setSentTyped] = useState(!!quickLogReview && Number(defaultValues?.amount) > 0)
  const [receivedCurrencyEdited, setReceivedCurrencyEdited] = useState<string>()
  // A card or loan preset is in the target's currency: between two currencies it fills the amount
  // received, and the amount sent follows from the rate feed unless the user typed it (LED-269, LED-293).
  const setReceived = (value: number) => {
    setReceivedCurrencyEdited(toAccountCurrency)
    setDestinationTyped(true)
    form.setValue('destination_amount', value, { shouldValidate: true })
    if ((sentTyped && Number(form.getValues('amount')) > 0) || !toAccountCurrency) return
    const sent = amountInCurrency({ amount: value, currency: toAccountCurrency, exchange_rate: null }, currencyValue, rateTable)
    if (sent !== null) form.setValue('amount', Math.round(sent * 100) / 100, { shouldValidate: true })
  }
  const loanAccounts = useMemo(() => accounts.filter((account) => account.type === 'loan'), [accounts])
  // Only loans that still owe something are offered when picking a new repayment (LED-181 item, OD-8);
  // `loanAccounts` stays the full list so editing an old repayment against a now-repaid loan still resolves it.
  const loanAccountsOwed = useMemo(() => loansOwed(accounts), [accounts])
  const cardAccounts = useMemo(() => accounts.filter((account) => account.type === 'credit_card'), [accounts])
  const editTargetMissing = editTarget === 'missing'
  const canEditKind = isEditing && canChangeSavedKind(editTarget)
  const isLoanRepayment =
    !isCardPayment &&
    (entryKind === 'loan-repayment' || Boolean(lockedLoanAccountId) || editTarget === 'loan')
  const isLiabilityPayment = isLoanRepayment || isCardPayment
  const selectedLoan = loanAccounts.find((account) => account.id === selectedLoanId)
  const selectedCard = cardAccounts.find((account) => account.id === selectedLoanId)
  const paymentTarget = selectedLoan ?? selectedCard
  const paymentSourceAccounts = useMemo(
    () =>
      accounts.filter(
        (account) =>
          account.type !== 'loan' &&
          account.type !== 'credit_card' &&
          account.id !== selectedLoan?.id
      ),
    [accounts, selectedLoan?.id]
  )

  const { subcategories } = useSubcategories(selectedCategoryId)
  const filteredCategories = categories.filter((category) => category.type === type || category.type === 'both')

  const {
    fileInputRef,
    previewUrl,
    uploading,
    uploadError,
    hasReceipt,
    handleFileChange,
    clearReceipt,
    prepareReceiptForSubmit,
  } = useReceiptAttachment({
    initialReceiptUrl: defaultValues?.receipt_url,
    userId: user?.id,
  })

  useEffect(() => {
    if (!description) return

    const rule = matchRule(description)
    if (!rule?.category_id) return

    const currentCategoryId = form.getValues('category_id')
    if (!currentCategoryId || currentCategoryId === autoCatCategoryId) {
      form.setValue('category_id', rule.category_id)
      startTransition(() => {
        setAutoCatCategoryId(rule.category_id)
      })

      if (rule.type_hint && !isLiabilityPayment && form.getValues('type') !== rule.type_hint) {
        form.setValue('type', rule.type_hint)
        onKindChange?.(rule.type_hint)
      }
    }
  }, [autoCatCategoryId, description, form, isLiabilityPayment, matchRule, onKindChange])

  const addTag = () => {
    const normalizedTag = tagInput.trim().toLowerCase().replace(/,/g, '')

    if (!normalizedTag || tags.includes(normalizedTag)) {
      setTagInput('')
      return
    }

    form.setValue('tags', [...tags, normalizedTag])
    setTagInput('')
  }

  const removeTag = (tag: string) => {
    form.setValue('tags', tags.filter((currentTag) => currentTag !== tag))
  }

  const handleAccountChange = (accountId: string | null) => {
    if (!accountId) return

    const selectedAccountRecord = accounts.find((account) => account.id === accountId)
    if (selectedAccountRecord) {
      // A loan or card in another currency stays chosen; the form asks for the amount received (LED-269).
      if (!quickLogReview) form.setValue('currency', selectedAccountRecord.currency)
      // A preset is what the card or loan receives, so a switch of currency keeps it (LED-293).
      if (presetReceived !== null && paymentTarget && toAccountCurrency) {
        const next = paySourceAmounts(presetReceived, selectedAccountRecord.currency, toAccountCurrency, (amount, from, to) =>
          amountInCurrency({ amount, currency: from, exchange_rate: null }, to, rateTable),
        )
        setSentTyped(false)
        setDestinationTyped(next.destination_amount !== null)
        form.setValue('destination_amount', next.destination_amount, { shouldValidate: true })
        form.setValue('amount', next.amount ?? 0, { shouldValidate: true })
      }
    }

    form.setValue('account_id', accountId)
  }

  // Pay from: the current account when it is in the target's currency, else defaultPaymentSource, which
  // falls back to another currency when none matches (LED-269). The amount is in the source's currency.
  const setPaymentSource = useCallback((target: Account) => {
    const current = accounts.find((account) => account.id === form.getValues('account_id'))
    const keep =
      current && current.type !== 'loan' && current.type !== 'credit_card' && current.currency === target.currency
    const sourceId = keep ? current.id : (defaultPaymentSource(accounts, target) ?? '')
    form.setValue('account_id', sourceId)
    form.setValue('currency', accounts.find((account) => account.id === sourceId)?.currency ?? target.currency)
  }, [accounts, form])

  const handleLoanChange = useCallback((loanId: string) => {
    const loan = loanAccounts.find((account) => account.id === loanId)
    if (!loan) return

    const currentDescription = form.getValues('description').trim()
    form.setValue('type', 'expense')
    form.setValue('to_account_id', loan.id)
    setPaymentSource(loan)
    if (!currentDescription || currentDescription.startsWith('Loan payment - ')) {
      form.setValue('description', `Loan payment - ${loan.name}`)
    }
    form.clearErrors(['account_id', 'to_account_id', 'amount'])
  }, [form, loanAccounts, setPaymentSource])

  const handleCardChange = useCallback((cardId: string) => {
    const card = cardAccounts.find((account) => account.id === cardId)
    if (!card) return

    const currentDescription = form.getValues('description').trim()
    const previousCard = cardAccounts.find((account) => account.id === form.getValues('to_account_id'))
    form.setValue('type', 'expense')
    form.setValue('to_account_id', card.id)
    setPaymentSource(card)
    if (isAutoCardPaymentDescription(currentDescription, previousCard?.name)) {
      form.setValue('description', defaultCardPaymentDescription(card.name))
    }
    form.clearErrors(['account_id', 'to_account_id', 'amount'])
  }, [cardAccounts, form, setPaymentSource])

  useEffect(() => {
    if (!isCardPayment || selectedLoanId) return
    // Only a locked card or the one card that owes is picked; with two or more owing the user chooses (LED-113).
    const initialCardId = resolveInitialCardId(cardAccounts, lockedCardAccountId)
    if (initialCardId) handleCardChange(initialCardId)
  }, [cardAccounts, handleCardChange, isCardPayment, lockedCardAccountId, selectedLoanId])

  // A locked card or loan already has its target, so the effects above never run for it; Pay from and
  // the description still need filling, or the submit fails with "Account is required" (LED-146).
  useEffect(() => {
    if (!isLiabilityPayment || isEditing || !paymentTarget) return
    if (!form.getValues('description').trim()) {
      form.setValue(
        'description',
        selectedCard ? defaultCardPaymentDescription(selectedCard.name) : `Loan payment - ${paymentTarget.name}`,
      )
    }
    if (paymentSourceAccounts.some((account) => account.id === selectedAccount)) return
    const source = defaultPaymentSource(accounts, paymentTarget) ?? ''
    if (source === selectedAccount) return
    form.setValue('account_id', source)
    form.setValue('currency', accounts.find((account) => account.id === source)?.currency ?? paymentTarget.currency)
    form.clearErrors('account_id')
  }, [accounts, form, isEditing, isLiabilityPayment, paymentSourceAccounts, paymentTarget, selectedAccount, selectedCard])

  useEffect(() => {
    if (!isLoanRepayment || selectedLoanId) return
    const initialLoanId = resolveInitialLoanId(loanAccounts, lockedLoanAccountId, editTarget)
    if (initialLoanId) handleLoanChange(initialLoanId)
  }, [editTarget, handleLoanChange, isLoanRepayment, loanAccounts, lockedLoanAccountId, selectedLoanId])

  const hasPickerStep =
    isLoanRepayment &&
    hasLoanPickerStep({ loanCount: loanAccountsOwed.length, lockedLoanAccountId, isEditing })

  const handleSubmitWithUpload = async (values: TransactionFormValues) => {
    if (quickLogReview) {
      const source = accounts.find((account) => account.id === values.account_id)
      if (!source?.is_active || source.currency !== values.currency) {
        form.setError('currency', { message: 'Choose an account that uses ' + values.currency + ', or correct the currency.' })
        return
      }
      const target = accounts.find((account) => account.id === values.to_account_id)
      if (values.to_account_id && (!target?.is_active || target.id === source.id)) {
        form.setError('to_account_id', { message: 'Choose a different active destination account.' })
        return
      }
      if (target && values.destination_amount !== null && quickLogReview.destinationCurrency
        && target.currency !== quickLogReview.destinationCurrency && target.currency !== receivedCurrencyEdited) {
        form.setError('destination_amount', { message: 'Check the amount received in ' + target.currency + '.' })
        return
      }
      if (values.to_account_id === values.account_id) {
        form.setError('to_account_id', { message: 'Choose a different destination account.' })
        return
      }
    }
    const repaymentLoan = loanAccounts.find((account) => account.id === values.to_account_id)
    if (isLoanRepayment && !repaymentLoan) {
      form.setError('to_account_id', { message: 'Choose the loan you are repaying' })
      return
    }
    if (isCardPayment && !cardAccounts.some((account) => account.id === values.to_account_id)) {
      form.setError('to_account_id', { message: 'Choose the card you are paying' })
      return
    }
    if (repaymentLoan) {
      if (values.account_id === repaymentLoan.id) {
        form.setError('account_id', { message: 'Choose a different account to repay this loan' })
        return
      }
      // What the loan receives: the amount received when it holds another currency (LED-269).
      const received = destinationAmountFor(values, repaymentLoan.currency) ?? values.amount
      if (exceedsOutstanding(received, getLoanAmountOwed(repaymentLoan))) {
        form.setError('amount', { message: 'Payment cannot exceed the outstanding loan amount' })
        return
      }
    }
    const receipt_url = await prepareReceiptForSubmit(values.receipt_url)
    // A new card payment is saved as a transfer into the card; see cardPaymentTransfer.
    const submitted = {
      ...values,
      receipt_url,
      destination_amount: destinationAmountFor(
        values,
        accounts.find((account) => account.id === values.to_account_id)?.currency,
      ),
    }
    await onSubmit(isCardPayment && !isEditing ? cardPaymentTransfer(submitted) : submitted)
  }

  const cardSummary =
    isCardPayment && selectedCard && !isEditing
      ? getCardPaymentSummary(selectedCard.balance, selectedCard.credit_limit, Number(crossCurrency ? destinationValue : amountValue))
      : null
  const cardPresets = cardSummary && selectedCard ? getCardPaymentPresets(selectedCard) : null
  const cardStatementDate = getCardDateInfo(selectedCard?.statement_day)
  const cardDueDate = getCardDateInfo(selectedCard?.due_day)
  const cardCurrency = selectedCard?.currency ?? DEFAULT_CURRENCY
  const setCardAmount = (value: number) => {
    setPresetReceived(value)
    if (crossCurrency) setReceived(value)
    else form.setValue('amount', value, { shouldValidate: true })
  }

  const saveLabel = submitLabel ?? (isLiabilityPayment ? 'Record payment' : 'Save')
  const amountCurrencyError = form.formState.errors.currency?.message

  const amountField = (
    <FormField
      control={form.control}
      name="amount"
      render={({ field }) => (
        <FormItem>
          <FormLabel>Amount</FormLabel>
          {/* The underline is this field's border: it takes the ring color while the amount has focus. */}
          <div className="flex items-center gap-3 border-b-2 border-input pb-1 has-[input:focus-visible]:border-ring has-[input[aria-invalid=true]]:border-destructive">
            <span aria-hidden className="money money-display text-display leading-12 text-muted-foreground">{getCurrencySymbol(currencyValue)}</span>
            <FormControl>
              <AmountInput
                bare
                placeholder="0.00"
                className="money money-display h-12 w-full min-w-0 flex-1 bg-transparent text-display leading-12 font-medium outline-none placeholder:text-muted-foreground/60"
                name={field.name}
                ref={field.ref}
                onBlur={field.onBlur}
                // A new entry starts at 0, which no save accepts (amount > 0). Show it empty, so typing
                // 12.50 reads 12.50 rather than 012.50.
                value={amountInputText(field.value)}
                onValueChange={(value) => {
                  setSentTyped(true)
                  setPresetReceived(null)
                  field.onChange(value)
                }}
              />
            </FormControl>
            <Select
              modal={false}
              value={currencyValue}
              onValueChange={(value) => { if (value) form.setValue('currency', value, { shouldValidate: true }) }}
              disabled={isLiabilityPayment && !quickLogReview}
            >
              <SelectTrigger size="sm" aria-label="Currency" aria-invalid={!!amountCurrencyError} className="w-auto shrink-0 max-md:data-[size=sm]:h-11 max-md:data-[size=sm]:rounded-md">
                <SelectValue />
              </SelectTrigger>
              <SelectContent alignItemWithTrigger={false} align="end">
                {CURRENCIES.map((currency) => (
                  <SelectItem key={currency.code} value={currency.code}>{currency.code}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <FormMessage />
          {amountCurrencyError && <p role="alert" className="text-sm font-medium text-destructive">{amountCurrencyError}</p>}
        </FormItem>
      )}
    />
  )

  const receivedField = crossCurrency && toAccountCurrency && (
    <FormField
      control={form.control}
      name="destination_amount"
      render={({ field }) => (
        <FormItem>
          <FormLabel>Amount received ({toAccountCurrency})</FormLabel>
          <FormControl>
            <AmountInput
              name={field.name}
              ref={field.ref}
              onBlur={field.onBlur}
              value={field.value}
              onValueChange={(value) => {
                setReceivedCurrencyEdited(toAccountCurrency)
                setDestinationTyped(true)
                setPresetReceived(null)
                field.onChange(value === '' ? null : value)
              }}
            />
          </FormControl>
          {destinationTyped ? null : suggestedDestination !== null ? (
            ratesAsOfLabel(rateTable) && (
              <p className="text-xs text-muted-foreground">Rate as of {ratesAsOfLabel(rateTable)}</p>
            )
          ) : (
            <p className="text-xs text-muted-foreground">
              {quickLogReview ? 'Enter the actual amount received'
                : `No exchange rate for ${currencyValue} to ${toAccountCurrency}. Enter what the account received`}
            </p>
          )}
          <FormMessage />
        </FormItem>
      )}
    />
  )

  if (hasPickerStep && !loanChosen) {
    return (
      <>
        <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4 sm:px-6 sm:py-5">
          <LoanPicker
            loans={loanAccountsOwed}
            selectedLoanId={selectedLoanId}
            restoreFocus={returnedToPicker}
            onChoose={(loanId) => {
              handleLoanChange(loanId)
              setLoanChosen(true)
            }}
          />
        </div>
        <div className="flex shrink-0 justify-end border-t border-border px-4 py-4 sm:px-6 max-md:hidden">
          <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
        </div>
      </>
    )
  }

  return (
    <Form {...form}>
      <form ref={reviewForm} onSubmit={form.handleSubmit(handleSubmitWithUpload)} className="flex min-h-0 flex-1 flex-col">
        <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-4 py-4 sm:px-6 sm:py-5">
          {canEditKind && (
            <KindSwitch
              value={type}
              // Keep the shared fields and clear those the new kind does not use, so the
              // schema never rejects something the user cannot see.
              onChange={(kind) => form.reset(applyKindChange(form.getValues(), kind))}
            />
          )}

          {editTargetMissing && (
            <p className="text-meta text-muted-foreground" role="status">
              The account this payment went to is not available, so it is shown as a plain expense. Its target is kept when you save.
            </p>
          )}

          {isLoanRepayment && (
            <FormField
              control={form.control}
              name="to_account_id"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Loan to repay</FormLabel>
                  <FormControl>
                    <AccountCombobox
                      accounts={loanAccounts}
                      value={field.value}
                      onValueChange={handleLoanChange}
                      placeholder="Choose a loan"
                      searchPlaceholder="Search loans…"
                      emptyMessage="No loan accounts found."
                      disabled={Boolean(lockedLoanAccountId)}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          )}

          {isLoanRepayment && selectedLoan && !isEditing && (
            <RepaymentAssist
              key={selectedLoan.id}
              loan={selectedLoan}
              form={form}
              received={crossCurrency ? { name: 'destination_amount', set: setReceived } : undefined}
              onPreset={setPresetReceived}
            />
          )}

          {isCardPayment && (
            <FormField
              control={form.control}
              name="to_account_id"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Card to pay</FormLabel>
                  <FormControl>
                    <AccountCombobox
                      accounts={cardAccounts}
                      value={field.value}
                      onValueChange={handleCardChange}
                      placeholder="Choose a card"
                      searchPlaceholder="Search cards…"
                      emptyMessage="No credit cards found."
                      disabled={Boolean(lockedCardAccountId)}
                    />
                  </FormControl>
                  {selectedCard && (cardStatementDate || cardDueDate) && (
                    <p className="text-xs text-muted-foreground">
                      {[cardStatementDate && `Statement closes ${cardStatementDate.label}`, cardDueDate && `payment due ${cardDueDate.label}`].filter(Boolean).join(', ')}
                    </p>
                  )}
                  <FormMessage />
                </FormItem>
              )}
            />
          )}

          {cardSummary && (
            <StatsBand
              items={[
                { label: 'Owed now', value: formatCurrency(cardSummary.owed, cardCurrency) },
                { label: 'Available', value: cardSummary.available == null ? '—' : formatCurrency(cardSummary.available, cardCurrency) },
                {
                  label: 'After payment',
                  value: formatCurrency(Math.abs(cardSummary.afterBalance), cardCurrency),
                  note: cardSummary.afterBalance > 0 ? 'statement credit' : cardSummary.afterBalance === 0 ? 'paid in full' : undefined,
                },
              ]}
            />
          )}

          {amountField}

          {cardSummary && cardPresets && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                <Button type="button" size="sm" variant="outline" disabled={cardPresets.full <= 0} onClick={() => setCardAmount(cardPresets.full)}>
                  Full balance
                </Button>
                {cardPresets.statement != null && cardPresets.statement > 0 && (
                  <Button type="button" size="sm" variant="outline" onClick={() => setCardAmount(cardPresets.statement ?? 0)}>
                    Statement balance
                  </Button>
                )}
              </div>
              {selectedCard?.credit_limit ? (
                <p className="text-meta text-muted-foreground">
                  {percent(cardSummary.utilisationBefore)}% of the limit used now
                  {cardSummary.utilisationAfter !== cardSummary.utilisationBefore && `, ${percent(cardSummary.utilisationAfter)}% after this`}
                </p>
              ) : null}
              {cardSummary.overpayment > 0 && (
                <p role="status" className="text-meta text-warning">
                  {formatCurrency(cardSummary.overpayment, cardCurrency)} more than the card owes. The extra stays on the card as credit.
                  {cardSummary.owed > 0 && (
                    <>
                      {' '}
                      <button
                        type="button"
                        className="rounded-xs font-medium underline underline-offset-2 focus-visible:ring-3 focus-visible:ring-ring focus-visible:outline-none"
                        onClick={() => setCardAmount(cardSummary.owed)}
                      >
                        Pay {formatCurrency(cardSummary.owed, cardCurrency)} instead
                      </button>
                    </>
                  )}
                </p>
              )}
            </div>
          )}

          {isLiabilityPayment && receivedField}

          <TransactionDescriptionField
            control={form.control}
            isOptional={type === 'transfer'}
            descriptionSuggestions={descriptionSuggestions}
            showSuggestions={showSuggestions}
            setShowSuggestions={setShowSuggestions}
          />

          <div className={cn('grid grid-cols-1 gap-x-4 gap-y-5', !isCardPayment && 'sm:grid-cols-2')}>
            <FormField
              control={form.control}
              name="account_id"
              render={({ field }) => {
                return (
                    <FormItem data-quick-log-account>
                    <FormLabel>{type === 'transfer' ? 'From account' : isLiabilityPayment ? 'Pay from' : 'Account'}</FormLabel>
                    <FormControl>
                      <AccountCombobox
                        accounts={isLiabilityPayment ? paymentSourceAccounts : accounts}
                        value={field.value}
                        onValueChange={handleAccountChange}
                        placeholder={isLiabilityPayment ? 'Choose payment account' : 'Select account'}
                        searchPlaceholder="Search accounts…"
                        emptyMessage={isLiabilityPayment ? 'No compatible accounts found.' : 'No accounts found.'}
                        disabled={Boolean(lockedAccountId) && type !== 'transfer'}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )
              }}
            />

            {type === 'transfer' ? (
              <FormField
                control={form.control}
                name="to_account_id"
                render={({ field }) => {
                  const selectedToAccount = accounts.find((account) => account.id === field.value)

                  return (
                    <FormItem data-quick-log-destination>
                      <FormLabel>To account</FormLabel>
                      <FormControl>
                        <AccountCombobox
                          accounts={accounts.filter((account) => account.id !== selectedAccount)}
                          value={selectedToAccount?.id ?? field.value}
                          onValueChange={(id) => {
                            if (quickLogReview && id !== field.value) {
                              const currency = accounts.find((account) => account.id === id)?.currency
                              if (currency !== (receivedCurrencyEdited ?? quickLogReview.destinationCurrency)) {
                                form.setValue('destination_amount', null)
                                setDestinationTyped(false)
                              }
                              setReceivedCurrencyEdited(undefined)
                            }
                            field.onChange(id)
                          }}
                          placeholder="Select account"
                          searchPlaceholder="Search destination accounts…"
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )
                }}
              />
            ) : !isCardPayment && (
              <FormField
                control={form.control}
                name="category_id"
                render={({ field }) => {
                  const selectedCategory = categories.find((category) => category.id === field.value)
                  const isAutoCategory = Boolean(autoCatCategoryId) && field.value === autoCatCategoryId

                  return (
                    <FormItem>
                      <FormLabel className="flex items-center gap-1.5">
                        Category
                        {isAutoCategory && (
                          <span className="inline-flex items-center gap-1 text-xs font-normal text-muted-foreground">
                          from a rule
                          <button
                            type="button"
                            aria-label="Clear the category the rule picked"
                            className="rounded-xs hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring focus-visible:outline-none"
                            onClick={() => {
                              setAutoCatCategoryId(null)
                              field.onChange(null)
                            }}
                          >
                            <X className="size-3.5" />
                          </button>
                        </span>
                        )}
                      </FormLabel>
                      <Select
                        modal={false}
                        onValueChange={(value) => {
                          if (value === NEW_CATEGORY_VALUE) {
                            setAddingCategory(true)
                            return
                          }
                          setAutoCatCategoryId(null)
                          field.onChange(value === UNCATEGORIZED_VALUE ? null : value)
                          form.setValue('subcategory_id', null)
                        }}
                        value={field.value ?? UNCATEGORIZED_VALUE}
                      >
                        <FormControl>
                          <SelectTrigger ref={categoryTrigger}>
                            <SelectValue placeholder="Select category">
                              {selectedCategory ? <CategoryLabel icon={selectedCategory.icon} name={selectedCategory.name} /> : 'Uncategorized'}
                            </SelectValue>
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent alignItemWithTrigger={false} align="start" className="scroll-pb-11">
                          <SelectItem value={UNCATEGORIZED_VALUE}>Uncategorized</SelectItem>
                          {filteredCategories.map((category) => (
                            <SelectItem key={category.id} value={category.id}>
                              <CategoryLabel icon={category.icon} name={category.name} />
                            </SelectItem>
                          ))}
                          {/* Stays in view below a long list; the list's scroll padding keeps it off the last category. */}
                          <div className="sticky bottom-0 bg-popover pb-1">
                            <SelectSeparator className="mt-0" />
                            <SelectItem value={NEW_CATEGORY_VALUE}>
                              <span className="inline-flex size-5 items-center justify-center"><Plus /></span>
                              New category
                            </SelectItem>
                          </div>
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )
                }}
              />
            )}
          </div>

          {!isLiabilityPayment && receivedField}

          {type !== 'transfer' && subcategories.length > 0 && (
            <FormField
              control={form.control}
              name="subcategory_id"
              render={({ field }) => {
                const selectedSubcategory = subcategories.find((subcategory) => subcategory.id === field.value)

                return (
                  <FormItem>
                    <FormLabel>
                      Subcategory <span className="font-normal text-muted-foreground">(optional)</span>
                    </FormLabel>
                    <Select
                      modal={false}
                      onValueChange={(value) => field.onChange(value === UNCATEGORIZED_VALUE ? null : value)}
                      value={field.value ?? UNCATEGORIZED_VALUE}
                    >
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue placeholder="Select subcategory">
                            {selectedSubcategory ? selectedSubcategory.name : 'None'}
                          </SelectValue>
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent alignItemWithTrigger={false} align="start">
                        <SelectItem value={UNCATEGORIZED_VALUE}>None</SelectItem>
                        {subcategories.map((subcategory) => (
                          <SelectItem key={subcategory.id} value={subcategory.id}>
                            {subcategory.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </FormItem>
                )
              }}
            />
          )}

          {type === 'transfer' && (
            <FormField
              control={form.control}
              name="transfer_fee"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Transfer fee <span className="font-normal text-muted-foreground">(optional)</span></FormLabel>
                  <FormControl>
                    <AmountInput
                      placeholder="0.00"
                      value={field.value}
                      onValueChange={(value) => field.onChange(value === '' ? null : value)}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          )}

          <div className="grid grid-cols-2 gap-x-3 gap-y-5 sm:gap-x-4">
            <FormField
              control={form.control}
              name="date"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Date</FormLabel>
                  <FormControl>
                    <Input type="date" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <TransactionRepeatsField form={form} isRecurring={!!isRecurring} />
            {isRecurring && <div className="col-span-2"><TransactionEndDateField form={form} /></div>}
          </div>

          <div className="space-y-5">
            <Button
              type="button"
              variant="ghost"
              className="-ml-3 px-3 max-md:h-11"
              onClick={() => setShowMoreDetails((value) => !value)}
              aria-expanded={showMoreDetails}
            >
              <ChevronDown className={cn('transition-transform', showMoreDetails && 'rotate-180')} />
              {type !== 'transfer' && goals.length > 0 ? 'Notes, tags, goal and receipt' : 'Notes, tags and receipt'}
            </Button>

            {showMoreDetails && (
              <>
                <FormField
                  control={form.control}
                  name="notes"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Notes</FormLabel>
                      <FormControl>
                        <Textarea value={field.value ?? ''} onChange={(event) => field.onChange(event.target.value || null)} rows={2} />
                      </FormControl>
                    </FormItem>
                  )}
                />
                <TransactionTagsField tags={tags} tagInput={tagInput} setTagInput={setTagInput} addTag={addTag} removeTag={removeTag} />
                {type !== 'transfer' && goals.length > 0 && <TransactionGoalField control={form.control} goals={goals} />}
                <TransactionReceiptField
                  fileInputRef={fileInputRef}
                  previewUrl={previewUrl}
                  uploadError={uploadError}
                  receiptReference={receiptReference}
                  hasReceipt={hasReceipt}
                  handleFileChange={handleFileChange}
                  clearReceipt={clearReceipt}
                  onReceiptRemove={() => form.setValue('receipt_url', null)}
                />
              </>
            )}
          </div>
        </div>

        <div className="flex shrink-0 flex-col gap-2 border-t border-border px-4 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))] md:flex-row md:items-center md:justify-between md:gap-4 md:px-6 md:py-4">
          <p className="text-meta text-muted-foreground empty:hidden">
            {type === 'expense' && !isLiabilityPayment && selectedCategoryId && dateValue && (
              <BudgetLeftNote categoryId={selectedCategoryId} subcategoryId={selectedSubcategoryId ?? null} date={dateValue} />
            )}
          </p>
          <div className="flex gap-2 md:ml-auto">
            {hasPickerStep && (
              <Button
                type="button"
                variant="outline"
                className="max-md:h-11"
                onClick={() => {
                  setReturnedToPicker(true)
                  setLoanChosen(false)
                }}
              >
                Back
              </Button>
            )}
            <Button type="button" variant="outline" className="max-md:hidden" onClick={onClose}>Cancel</Button>
            <Button type="submit" className="max-md:h-11 max-md:flex-1" disabled={form.formState.isSubmitting || uploading}>
              {uploading ? <><Loader2 className="animate-spin" />Uploading…</> : form.formState.isSubmitting ? 'Saving…' : saveLabel}
            </Button>
          </div>
        </div>
      </form>
      {type !== 'transfer' && (
        <AddCategoryDialog
          open={addingCategory}
          onOpenChange={setAddingCategory}
          entryType={type}
          finalFocus={categoryTrigger}
          onCreated={(id) => {
            setAutoCatCategoryId(null)
            form.setValue('category_id', id, { shouldDirty: true, shouldValidate: true })
            form.setValue('subcategory_id', null)
          }}
        />
      )}
    </Form>
  )
}
