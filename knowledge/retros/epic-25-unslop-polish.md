# Epic 25 — unslop polish and type pass (LED-334 to LED-343)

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
