# Retro: LED-433, 13th month pay removed

The owner doesn't use it and had it removed from both apps on 2027-01-01. The phone app never had the page. Its ticket is
in `ledger-android`.

- Gone: the page and its tab in Reports, the picks, their helpers and tests, and what the legal pages said about them.
  `/thirteenth-month` says "Page not found".
- **"Counts as salary" stays.** It was made for this page, but Home also uses it, to mark paydays. The form says that now.
- `20270101120000_drop_thirteenth_month.sql` drops both tables and both functions. It changed no transaction, account or
  category on the local data.
- **A migration that drops something goes after the client**, the other way round than one that adds. The page of a client
  that is still open reads the tables.
- A browser can still hold picks from before LED-267. `forgetRetiredKeys()` removes them when the app starts, so no row
  on the Cookies and storage page has to name them.

## Validation

- 381 tests that read or import what changed, `tsc -b`, ESLint on the changed files and a production build pass.
- Local Supabase: rebuilt from nothing, database lint and the 13 pgTAP files pass, types generated again.
- In the browser, 1024 and 375 wide: Reports with two tabs, the old address, the category form, an old key removed at start.

## Backlog

- The hosted database still has the tables until the owner has the migration applied.
- `supabase/tests/concurrency.sh` did not run here (this PC has no `psql`). CI runs it.
