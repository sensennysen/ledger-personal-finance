# Retro: the actions Epic 27 left unclicked

Clicked through on a local copy with throwaway users, comparing the screen with the database. Fixes are LED-384 to LED-388.

| Action | Result |
| --- | --- |
| Delete a wallet | Cancel changes nothing; an empty wallet goes. A wallet with entries was refused without a word (LED-384). |
| Delete a login | Every row and receipt goes, and nothing personal stays in the browser. A second user's data is untouched. |
| Card payment | Card, bank and amount due are right for part, full and over payments, and after an edit, a delete and an undo. The exception is fixed in LED-389, below. |
| Offline conflicts | Nothing is overwritten silently. Keep mine, Keep theirs and Discard each do what they say, for edits and deletes. |
| Clear storage | Warns before unsynced entries are lost. The cleared entry stayed in the list (LED-385). |
| Drafts | Finishing, editing and discarding move the balance once, or not at all. |
| Add from last cycle | Adds the right budgets, none twice. |
| Dragging | Accounts, categories and Home cards save. Accounts and Home were also reloaded. |
| PDF export | Totals match the page. Negative amounts printed as `"USD` spread past the column (LED-386). |
| Overdue loan | Home, Accounts and the loan page agree. Paying clears the oldest installment first. |
| Several currencies | Totals, budgets and reports convert. A currency with no rate is left out and named. |

Also found: Home's loading bar was a `<div>` in a `<p>` (LED-387), and Home called a budget spent to the cent "over budget, $0.00 more than its limit" (LED-388).

## LED-389: card statements

Paying 250 and then 200 on a 400 statement and deleting the 200 left 200 paid, because the amount was moved by a delta
and cut off at the statement. Editing a payment from before the statement closed could also count it as paid now. The
paid amount is now the sum of the payments stamped with the current statement (migration `20261224120000`).
An amount already wrong on a card is not rewritten by the migration: it corrects itself at the next change to a payment on that
statement, or when the next statement closes. The migration still has to be applied to the hosted database.

The owner approved the wording of the legal pages on 2026-12-24.

## Backlog

- The PDF's font covers Latin letters only. A description in Japanese, for example, prints as other characters.
  Fixing it means shipping a font with the export.
- PDF headings over amounts are left-aligned while the amounts are right-aligned.
- Cleared while offline, an unsynced entry stays in the list until the connection is back.
- Dragging was not tested for subcategories and rules, which share the categories' code.
- Not checked on a real phone or with a screen reader.
