# Epic 25 — unslop polish and type pass (LED-334 to LED-348)

An `/unslop` audit on 2026-12-14 found Ledger mostly designed, with a few signs left. This pass fixes the
craft and keeps the product: same tokens, fonts, layout and features. One commit per ticket, directly on
`main` at the owner's request, not pushed.

| Ticket | Change |
| --- | --- |
| LED-334 | Radius scale on the 4px grid (8 / 10 / 12 / 16 / 20 / 24 / 28). Pixel radii in 20 files became tokens. |
| LED-335 | Stat cards lost their coloured icon tiles, Home's gradient hairline and Reports' glow blob. `--chart-5` is muted; `.hover-lift` is gone; the FAB shadow is neutral. |
| LED-336 | `ui/category-icon.tsx`: one 20px box for category marks in every list. The 📦 default, the form's 💳 and Home's In/Out emoji became lucide icons. |
| LED-337 | About 90 Title Case strings to sentence case. No greeting: Home has a screen-reader-only heading and the date; phones show "Home". |
| LED-343 | Card subtitles that repeated the title or cycle were cut; hints, errors, route titles and `index.html` meta trimmed. |
| LED-338 | 41 uppercase tracked labels became 12px, weight 500, normal tracking. The logo reads "Ledger" at 16px. |
| LED-339 | Type tokens for 11, 13, 28, 32 and 40px; 112 hand-typed sizes snapped; `font-bold` gone (figures 500, headings 600); `.money` no longer tightens small amounts; `.money-display` for 28px figures. |
| LED-340 | Home's stat cards compare to the previous cycle, day for day while it is open ("↓ 4.1% vs Nov 1 – Nov 14"); net worth shows its change this cycle. Pure `src/lib/dashboardComparison.ts`, tested. |
| LED-341 | Charts: solid horizontal hairlines, DM Mono 11px muted ticks. |
| LED-342 | `transition-all` replaced by named properties; the colour picker's hover scale became a ring; `.press-scale` is 0.98 without a fade; one easing curve. |

`tests/uiCraft.test.mjs` fails if an uppercase tracked label, a hand-typed size, a 700+ weight, a pixel
radius, `transition-all` or `hover:scale` comes back.

## Validation

- `pnpm lint`, `pnpm build` and `pnpm test` pass: 1,267 Node tests (1,258 before, plus 4 comparison and
  5 guard tests) and the redesign checks.
- In the browser pane against local Supabase, with the documented seed's demo user (deleted afterwards;
  the local database is back to no users):
  - Home at 1440×900, dark and light: stat figures 28px / 500 / −0.02em; labels 12px / 500 / normal
    tracking; comparisons 11px, coloured by the news. No element has `text-transform: uppercase`, and none
    transitions `all`.
  - The comparisons match `psql`: expenses 2,218.99 against 2,313.99 for Nov 1–14 (↓ 4.1%), income 0
    against 640 (↓ 100%).
  - Reports and Home charts draw solid horizontal grids with mono ticks.
  - At 375×812 the top bar still said "Good day, Demo": LED-337 had only removed the page's greeting, and
    `AppLayout` built its own for phones. Fixed in `7b41b88`.
  - No console errors.

## Decisions

- The mockup showed "December 2026" as Home's heading. The shell's second row already shows "Home" and
  the cycle, so the heading is screen-reader only and the date stays visible.
- LED-338 planned a `SectionLabel` component. The labels are `p`, `span`, `h2` and grid header rows, so they
  share a class pattern instead.
- LED-340 needed no new read: transactions load in full, so last cycle's rows are already in memory.

## Backlog

- Meter fills still transition `width` (now named, not `all`). Moving them to `transform: scaleX` would
  avoid layout work, but every fill's markup would change.
- Reports' net worth card still reads "Assets minus liabilities"; Home now shows the change instead.
  Consider the same there.
- Emoji stay inside existing category tiles (transaction rows, search, overspending, Categories) and select
  menus: they are the user's own category marks. A status dot instead is a product decision.
- Not checked in the browser: Budgets, Accounts, Settings, Categories, the transaction sheet and the login
  page after the label and type changes; tablet widths; `prefers-reduced-motion` with the new press scale.
- The first-run checklist's fade-in made the first phone screenshot look washed out; it settled after a
  moment. Not investigated.
- Nothing is pushed. A push to `main` deploys to production, and CI's audit step has been red since
  2026-12-09.

## Second pass (LED-344 to LED-348)

The first pass was pushed as `253d264`. A re-audit the same day rendered the screens it had not looked at
(Budgets, Categories, Activity, Accounts, Settings, Login) and found five more groups of signs.

| Ticket | Change |
| --- | --- |
| LED-344 | About 15 Title Case labels that follow an icon (`/>Add Budget`), which LED-337's scan could not see. Settings said "Colour" and "Color" side by side. |
| LED-345 | Summary figures were set four ways (DM Mono 28 and 20, Roboto 24 twice). All are `.money` at 28px (20px on phones). |
| LED-346 | The "Over budget" tile was gold with nothing over; row delete icons were red at rest; every budget row said "Monthly" and every category "Default" in pills. |
| LED-347 | 17 three-dot ellipses, placeholders with ellipses, two descriptions that repeated the page name, tight tracking on 20px titles, one italic, icons in five sizes. |
| LED-348 | Activity rows showed four actions and up to five pills each. Actions now appear on hover or focus (always on touch) and have aria-labels; one category chip. |

### Validation

- `pnpm lint`, `pnpm build` and `pnpm test` pass: 1,270 tests (three new guard tests).
- In the browser pane against local Supabase, with the seed's demo user (deleted afterwards):
  - Activity at 1440: row actions have opacity 0 at rest; focusing "Edit Trattoria Roma" shows that row's
    actions and no other row's. One chip per row; tags and the repeat interval are muted text.
  - Budgets, Accounts and Categories: summary figures render in DM Mono at 28px; "Over budget 0" has a
    plain border; delete icons are muted.
  - Console: only the known dev-server `blob:` worker CSP error and the stale-session 400 (pattern item 31).

### Lessons

- A scan of strings misses text that sits after a JSX element. LED-344's detector matched `>`, `/>` and
  quotes, across line breaks.
- The first pass checked Home and Reports in the browser and the rest only in code. The second pass found
  its five tickets on the screens that were never rendered: render every screen a pass touches.

### Backlog

- Hover reveal was checked through keyboard focus; a real pointer hover was not exercised (the pane's
  synthetic hover does not set `:hover`). Touch tablets at `sm`+ were not checked.
- Settings, Login and phone widths were not re-rendered after the second pass.
- Login's empty right half and its generic tagline, and neutral tiles with a color dot instead of tinted
  category tiles, were suggested and not done.
- Meter fills still animate `width`.
- Not pushed.

## Third pass (LED-349 to LED-354)

The second pass was pushed as `e639520`. A third run drove headless Chrome over CDP through 97 scenes
(plus 9 re-runs for overlays whose trigger the first selector missed): every route, overlay, empty and
failed-read state, at 1440 and 390, light and dark. Each scene measured the signs from computed styles
and saved a screenshot; every screenshot was looked at.

| Ticket | Change |
| --- | --- |
| LED-349 | A regression from LED-347: with the description gone, the Categories actions could not wrap and ran off a phone screen. |
| LED-350 | Home turned a failed read into $0.00 and "No transactions yet" under its own warning banner. Figures now show a muted dash and cards say they couldn't load. |
| LED-351 | "13th Month", "13th Month Pay" and "13th month pay" named one page; the phone button read "13th Mo". |
| LED-352 | Four Title Case dialog and card titles; 26 "could not" messages against 68 "couldn't"; a generic read fallback; a stale manifest description. |
| LED-353 | A base `h1` rule tracked 20px titles; `money-display` tracked 20px phone figures; `strong` and `th` drew at 700. |
| LED-354 | The social preview's glow and uppercase labels; Roboto 600 was never loaded, so every `font-semibold` drew at 700; overlays transitioned `all`. |

### Validation

- `pnpm lint`, `pnpm build` and `pnpm test` pass: 1,285 tests (`homeUnread.test.mjs` and four guards).
- Full sweep after the fixes, same 97 scenes: weight above 600, negative tracking under 24px and
  `transition-all` went from 24, 116 and 50 findings to 0. What remains is category emoji (the user's own
  marks), skeleton pulses while loading, merchant and account names, and zero-alpha shadows.
- With every REST read blocked, Home shows dashes and "Couldn't load …" in each card.
- At 390px Categories shows all three actions and Reports reads "13th month".
- Local demo and throwaway users were deleted afterwards.

### Lessons

- A rule can live outside the class names a scan reads: the `h1` base rule, the browser's bold `strong`
  and `th`, a `duration-*` with no property, and a font weight that was never loaded. Computed styles in a
  real browser found all four; the source scans had passed.
- Removing an element can break a layout that leaned on it. LED-347's description removal passed every
  test and only showed up on a phone render.

### Backlog

- Nav icons carry a 10px sub-glyph (288 hits, one per nav item per scene); left as a deliberate mark.
- A real pointer hover and touch tablets at `sm`+ were still not exercised.
- Login's empty right half and generic tagline, neutral category tiles and meter fills animating `width`
  remain suggestions.
- Not pushed.
