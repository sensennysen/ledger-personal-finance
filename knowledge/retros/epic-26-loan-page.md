# Epic 26 — Loan page redesign (LED-355 to LED-363)

The Loan page repeated itself: four summary cards, a side column, a card per purchase, a payment schedule and
a list of payment splits. With 18 purchases it was mostly scrolling. It now answers three questions in order:
what is owed, what is due next, and what it is made of. One commit per ticket, directly on `main`.

| Ticket | Change |
| --- | --- |
| LED-355 | `src/lib/loanOverview.ts`: monthly totals, end dates, paid-off split, sorts. Pure and tested. |
| LED-356 | Two tabs, Overview and Activity. A band with Outstanding, Repaid and Debt-free. |
| LED-357 | One Due card with the page's only payment button and the four largest items. |
| LED-358 | A bar per month until the last installment. |
| LED-359 | Purchases are a table: Active / Paid off, search and sort from 6 purchases, totals, paid-off ones folded. |
| LED-360 | A purchase opens in a sheet: terms, payments, and the share imported as already paid. |
| LED-361 | Activity rows say what each repayment paid. The schedule and splits cards are gone. |
| LED-362 | Phones: one summary card, the chart inside the Due card, two-line purchase rows. |
| LED-363 | The unitemized-balance dialog title is sentence case, and the title guard covers it. |

## Found on the way

Small solid buttons had lost their label color across the app since LED-339. `tailwind-merge` doesn't know
custom font sizes, so it read `text-meta` as a text color and dropped `text-primary-foreground`. `cn` now goes
through `src/lib/mergeClasses.ts`. **A new `--text-*` token must be added there**;
`tests/mergeClasses.test.mjs` fails until it is.

The same fix makes `text-meta` apply where a color used to remove it, so the top navigation is 13px, as
LED-339 meant.

## Decisions

- Paid-off purchases count towards Repaid.
- The chart caption names the amount the payments settle at, not only the next drop.
- A loan's future-dated payments still show beside Outstanding (LED-251).
- On phones, Edit and Remove are in the purchase's sheet; the rows have no menu.

## Validation

- `pnpm lint`, `pnpm build`, 1,307 Node tests and the redesign checks pass.
- Headless Chrome against local Supabase, at 1440 and 390 wide, with an 18-purchase loan, a one-purchase loan, a
  loan with no purchases, one with everything paid off, and a blocked purchases read. The 18-purchase loan
  also in dark. No sideways scroll at 390; its page is about 1,670px tall there.
- Escape closes the purchase sheet and focus returns to the purchase's name.

## Backlog

- Not checked on a real phone or with a screen reader.
- Edit account is 36px tall on phones on every account page, under the 44px target.
- Not checked with a non-USD loan or with an overdue installment in the browser.
