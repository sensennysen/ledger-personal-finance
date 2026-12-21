# Epic 26 — build order

Phases for `epic-26-loan-page-tasks.csv` (LED-355 to LED-363, 9 tickets, 26 points).

## Where this epic comes from

On 2026-12-21 a review of the Loan account page, with a local loan of 18 financed purchases, found the
Purchases tab 3,130 px long on desktop and 3,920 px on a phone. Each purchase is a card with about ten
fields and two pills; six paid-off purchases sit among the active ones in start-date order; the next
payment shows four times and there are three payment buttons; the payment schedule is under every card;
the Summary tab holds an always-empty Scheduled cell and an Account card with only type and currency;
"Recent payment splits" takes half the width when empty; and the two bar tones need a legend.

There is no arch doc for this page. The before-and-after Design canvas "Loan page redesign" (desktop
and phone) is the spec, as Epic 25's audit was. No database change: everything comes from
`loan_purchases`, `loan_payment_allocations` and `getLoanDeadlines()`.

## Order

| Phase | Ticket | Why here |
| --- | --- | --- |
| 0 | LED-363 Dialog title and guard | Independent and small; tightens the guard before new dialogs land |
| 1 | LED-355 Loan schedule helpers | Pure and tested; every later ticket reads from it |
| 2 | LED-356 Overview and Activity, three figures | Sets the page frame the rest fills |
| 3 | LED-357 Due card | Takes over all three payment buttons |
| 3 | LED-358 Monthly payments chart | Needs only LED-355 and the frame |
| 4 | LED-359 Purchases table | The biggest change; replaces the cards |
| 5 | LED-360 Purchase detail sheet | Receives the imported split and per-purchase splits the table drops |
| 6 | LED-361 Splits in Activity; old sections retired | Only once the Due card, chart and table cover them |
| 7 | LED-362 Phone layout | Last, over the finished pieces |

One commit per ticket, `type(LED-NNN): …`.

## Open questions, with the defaults the tickets assume

1. Repaid % keeps counting paid-off purchases, as `loanProgress()` does today (LED-356).
2. The Account facts card goes; a loan's currency shows in the header line only when it is not the
   default currency (LED-356).
3. A purchase opens in a sheet in the `EntryDetail` pattern, not an expanding row (LED-360).

## Validation

After each ticket: `pnpm lint`, `pnpm build`, `pnpm test`. At the end: the 18-purchase local scenario on
desktop (1440) and phone (390), light and dark, against the canvas, with a throwaway local user deleted
afterwards; a loan with no purchases and one with every purchase paid off; and a retro in
`knowledge/retros/`.
