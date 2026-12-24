import { z } from 'zod'
import { formatNumber } from './money.ts'

export const MAX_MONTHLY_INTEREST_PCT = 10

export const monthlyRateSchema = z.coerce.number({ error: () => `Enter a rate like ${formatNumber(1.25)}` })
  .min(0, 'Interest cannot be negative')
  .max(MAX_MONTHLY_INTEREST_PCT, {
    error: () => `Monthly rate can't exceed ${MAX_MONTHLY_INTEREST_PCT}% — enter ${formatNumber(1.25)} for ${formatNumber(1.25)}%, not 125`,
  })
