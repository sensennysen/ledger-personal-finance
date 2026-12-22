# Epic 27 — build order

Phases for `epic-27-redesign-tasks.csv` (LED-364 to LED-380, 17 tickets, 84 points).

## Where this epic comes from

On 2026-12-22 every screen was audited against the unslop rules, and the findings were drawn as a mockup of
each screen ("Ledger redesign mockup", desktop and phone, light and dark). The mockup is the spec. No database
change.

## Order

| Phase | Ticket | Why here |
| --- | --- | --- |
| 1 | LED-364 Shared rules and shell | Every screen draws from it |
| 2 | LED-365 Home, LED-366 Accounts | The two most opened screens settle the card, table and figure shapes |
| 3 | LED-367 Activity, LED-368 account pages | One entry table, reused by everything after |
| 4 | LED-369 Budgets, LED-370 Categories | |
| 5 | LED-371 Reports, LED-372 13th month | |
| 6 | LED-373 Settings, LED-374 first run, LED-375 sign-in and legal | |
| 7 | LED-376 entry form, LED-377 add menu, LED-378 search, LED-379 panels | Surfaces that open over the screens above |
| 8 | LED-380 leftovers | Import, split, queue, pickers, empty states, tablet headers |

One commit per ticket, except three pairs that change the same lines: LED-367 with LED-368, LED-373 with
LED-374, and LED-376 with LED-377.

## Validation

After each ticket: `pnpm lint`, `pnpm build`, `pnpm test`. Screens compared with the mockup in headless Chrome on
local Supabase, with throwaway local users deleted afterwards. The retro is `knowledge/retros/epic-27-redesign.md`.
