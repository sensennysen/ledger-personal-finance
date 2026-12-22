// 13th Month Pay selection helpers (LED-97). Under PD 851 only basic salary
// counts, and the category is already on every income record, so one click can
// pre-tick the salary rows and turn a manual pass into a review. Which categories
// are salary is the user's flag, categories.counts_as_salary (LED-236), passed in
// as a set of category ids.

export interface IncomeRecord {
  id: string
  date: string
  category_id?: string | null
  category?: { name: string } | null
}

function isSalary(record: IncomeRecord, salaryCategoryIds: ReadonlySet<string>): boolean {
  return !!record.category_id && salaryCategoryIds.has(record.category_id)
}

/** Ids of the records whose category counts as salary. */
export function salaryOnlySelection(records: IncomeRecord[], salaryCategoryIds: ReadonlySet<string>): Set<string> {
  return new Set(records.filter((r) => isSalary(r, salaryCategoryIds)).map((r) => r.id))
}

export function monthKey(date: string): string {
  return date.slice(0, 7)
}

/** Records grouped by YYYY-MM: months ascending, records newest first. */
export function groupByMonth<T extends IncomeRecord>(records: T[]): [string, T[]][] {
  const map = new Map<string, T[]>()
  for (const r of records) {
    const key = monthKey(r.date)
    const arr = map.get(key)
    if (arr) arr.push(r)
    else map.set(key, [r])
  }
  for (const arr of map.values()) arr.sort((a, b) => b.date.localeCompare(a.date))
  return Array.from(map.entries()).sort(([a], [b]) => a.localeCompare(b))
}

export type Pd851RowId = 'basic' | 'overtime' | 'allowances' | 'other'

export interface Pd851Row {
  id: Pd851RowId
  label: string
  /** True when PD 851 counts this pay as basic salary. */
  counts: boolean
  /** Ticked records whose category reads like this row. */
  selected: number
  /** Records like this row that are not ticked. */
  leftOut: number
}

// The excluded kinds are matched on the category name: they only warn that a ticked record
// looks like pay PD 851 leaves out. Basic salary is the user's flag.
const PD851_PATTERNS: Record<Exclude<Pd851RowId, 'basic'>, RegExp> = {
  overtime: /\b(overtime|holiday|night|premium|differential)\b/i,
  allowances: /\b(allowances?|bonus(es)?|commission|incentives?|benefits?|13th|thirteenth)\b/i,
  other: /\b(freelance|business|investment|dividends?|interest|rental|gifts?|refunds?)\b/i,
}

const PD851_LABELS: Record<Pd851RowId, string> = {
  basic: 'Basic salary',
  overtime: 'Overtime, holiday and night-shift premiums',
  allowances: 'Allowances, bonuses and other benefits',
  other: 'Freelance and other income',
}

/**
 * The four PD 851 rules as a tick/cross list. Each row also counts the ticked
 * records that look like it, so a cross row with `selected > 0` is a warning
 * that the estimate includes pay PD 851 leaves out.
 */
export function pd851Checklist(
  records: IncomeRecord[],
  included: Set<string>,
  salaryCategoryIds: ReadonlySet<string>,
): Pd851Row[] {
  const tally = (test: (record: IncomeRecord) => boolean) => {
    const like = records.filter(test)
    const selected = like.filter((record) => included.has(record.id)).length
    return { selected, leftOut: like.length - selected }
  }
  const reads = (record: IncomeRecord, id: keyof typeof PD851_PATTERNS) =>
    !isSalary(record, salaryCategoryIds) && PD851_PATTERNS[id].test(record.category?.name ?? '')
  return [
    { id: 'basic', label: PD851_LABELS.basic, counts: true, ...tally((r) => isSalary(r, salaryCategoryIds)) },
    ...(['overtime', 'allowances', 'other'] as const).map((id) => ({ id, label: PD851_LABELS[id], counts: false, ...tally((r) => reads(r, id)) })),
  ]
}
