# Epic 27 — Redesign (LED-364 to LED-380)

Each screen now leads with the one figure it is for, and the rest follows the same few rules: white cards on
grey, one table style, one money format, one accent, line icons. The mockup from the 2026-12-22 audit is the
spec. No database change. Branch `feature/epic-27-redesign`.

| Ticket | Change |
| --- | --- |
| LED-364 | Tokens, control shapes, money and date formats, line icons, header row and phone bar. |
| LED-365 | Home: spending through the cycle against the last one, net worth, Coming up, one banner. |
| LED-366 | Accounts: assets and liabilities as two tables. |
| LED-367, LED-368 | Activity as one table; account pages lead with the balance and what is due. |
| LED-369 | Budgets lead with what is left; past cycles and goals in one list each. |
| LED-370 | Categories sorted by spending with an edit panel; rules in order. |
| LED-371, LED-372 | Reports lead with net; 13th month pay is a tab. |
| LED-373, LED-374 | Settings in one column; setup replaces Home until the first entry. |
| LED-375 | Sign-in shows the product; legal pages on white. |
| LED-376, LED-377 | One entry form, amount first; the add menu says what is due. |
| LED-378, LED-379 | Search, entry detail and Home panels. |
| LED-380 | Import, split, queue, purchase panels, account picker, empty states, offline banner, tablet headers. |

## Changes people will notice

- "Change kind" is a switch between expense, income and transfer. It no longer turns an entry into a card or
  loan payment; those start from the add menu or the account.
- "Top categories, this filter" left Activity. The donut and treemap views, the coverage strip and the account
  balances card left Reports. The goal color picker is gone. The profile picture is not in Settings.
- Home's detail pane is a panel over the page instead of a docked column.
- Setup no longer asks to confirm the month cycle. `pay_cycle_confirmed_at` is still written but nothing reads it.
- Being offline is amber. Red is for something that failed.

## Found on the way

- A `//` comment inside JSX prints on screen, and neither the linter nor the tests see it. It reached every form
  for a few minutes and only a screenshot showed it.
- A select ends with a hidden input, so `space-y-*` left 8px under every one. `FormItem` now ignores it.
- Page headers were checked at 1440 and 390 only. At 768 the titles of Reports, Budgets and Categories were cut
  off, and the minus of Liabilities wrapped onto its own line. **Check 768 as well.**

## Validation

- `pnpm lint`, `pnpm build` and `pnpm test` pass.
- Headless Chrome on local Supabase: every screen at 1440 and 390, most in both themes, the main ones at 768.
- Clicked through there: add, edit, split, delete and undo an entry; add an entry offline and sync it; a CSV with
  a broken row, and a clean one to the end; a loan repayment; save and use a template; add, move, delete and undo
  a rule; reorder, merge and delete categories; reorder accounts; delete a budget; add money to a goal; save the
  profile; the menus on budgets, goals, accounts, reports and phone Activity.

## Backlog

- The date format in Settings changes nothing outside Settings, and the number format only reaches entry
  amounts, not totals. Both were so before this epic.
- Fixed after the epic, in LED-381: a CSV with a Type column but no Currency column was read by the sign of
  Amount, so positive expenses came in as income. In LED-382: a file headed Transaction Date with a single
  Amount column was refused as having no transactions.
- Put back after the epic, in LED-383: account icons in the color their owner picked. The redesign drew them all
  grey, and accounts of one type could no longer be told apart. A color someone chose is content, not decoration.
- Legal pages: spelling only was changed. The owner still has to approve the wording.
- Not built from the mockup: a period control on net worth, and "Payroll still to come" on 13th month.
- Not clicked: reordering by dragging (the arrows were), adding the budgets from "Add from last cycle", clearing
  storage, deleting an account, exporting a PDF, a card payment to the end, the review list with drafts, and
  conflicts in the offline queue.
- Not checked on a real phone, with a screen reader, or with more than one currency.
