# Epic 25 — build order

Phases for `epic-25-unslop-polish-tasks.csv` (LED-334 to LED-354, 21 tickets, 54 points).

## Where this epic comes from

On 2026-12-14 an `/unslop` audit of `origin/main` (`2755fe9`) found the app mostly designed, with a few
signs left: radii off the 4px grid, colour in the chrome (icon tiles, a glow, a gradient hairline), emoji
used as icons, Title Case and uppercase tracked labels, sizes and weights typed by hand, stat figures with
no reference point, dashed chart grids, `transition-all`, and copy that said things twice. Polish mode:
the M3 tokens, Roboto and DM Mono, the layout and every feature stay. A before-and-after mockup of Home
was made as a Design canvas artifact.

Built directly on `main` at the owner's request, one commit per ticket. Not pushed: a push to `main`
deploys to production.

## Order

The order is spacing, colour, icons, copy, type, details, motion, as the audit runs. Copy comes before
type because a label's length decides its size.

| # | Ticket | Summary | Pts | Commit |
| --- | --- | --- | --- | --- |
| 1 | LED-334 | Radii on the 4px grid | 3 | `acdf64c` |
| 2 | LED-335 | Neutral chrome | 3 | `27c2afd` |
| 3 | LED-336 | One box for category icons | 3 | `500497b` |
| 4 | LED-337 | Sentence case; no greeting | 3 | `8ff79bd`, `7b41b88` |
| 5 | LED-343 | Say it once (copy and meta) | 3 | `f7d9f07` |
| 6 | LED-338 | Labels without uppercase tracking | 3 | `db2311a` |
| 7 | LED-339 | One type scale, two weights | 5 | `bb36782` |
| 8 | LED-340 | Stat cards compare to last cycle | 5 | `7e2e43a` |
| 9 | LED-341 | Quiet chart grids, mono ticks | 1 | `8272450` |
| 10 | LED-342 | Named transitions, one curve | 2 | `7c235c1` |
| — | guard | `tests/uiCraft.test.mjs` | — | `e99a943` |

LED-343 was added after the plan was written (a verbosity scan of 651 UI strings), so its number is out of
order. It went right after LED-337 because both rewrite the same strings.

## Second pass (re-audit of `253d264`, 2026-12-14)

A second `/unslop` run looked at the screens the first pass never rendered: Budgets, Categories, Activity,
Accounts, Settings and Login.

| # | Ticket | Summary | Pts | Commit |
| --- | --- | --- | --- | --- |
| 11 | LED-344 | Sentence case LED-337 missed | 2 | `012d188` |
| 12 | LED-345 | One figure style for money | 2 | `5b3fc3b` |
| 13 | LED-346 | Color only where it means something | 2 | `6ebe8d4` |
| 14 | LED-347 | Ellipses, placeholders, tracking, icon sizes | 3 | `a40661c` |
| 15 | LED-348 | Quieter Activity rows | 3 | `278575d` |
| — | guard | ellipses, italic, tracking, red deletes | — | `9a4b9fa` |

## Third pass (full sweep of `e639520`, 2026-12-14)

A scripted sweep rendered 106 scenes: every route, dialog, sheet, menu and form, empty and failed-read
states, desktop and phone, light and dark.

| # | Ticket | Summary | Pts | Commit |
| --- | --- | --- | --- | --- |
| 16 | LED-349 | Categories actions wrap on phones | 1 | `e73bedf` |
| 17 | LED-350 | Home shows a failed read as unknown | 3 | `6016a8e`, `a26d9e5` |
| 18 | LED-351 | One name for 13th month pay | 1 | `7c9f3de` |
| 19 | LED-352 | Sentence-case titles, one error voice | 2 | `3e6e0d6`, `4688e9a` |
| 20 | LED-353 | No small-text tracking, medium emphasis | 2 | `a35336f` |
| 21 | LED-354 | Social preview, semibold, overlay transitions | 2 | `1a300e9` |
