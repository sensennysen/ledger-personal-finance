# Retro: LED-390, typed amounts follow the number format

The backlog of Epic 27 said the formats in Settings barely did anything. That was already out of date: `66b51af` had
made every screen follow them. Scanning each page with German numbers and day-first dates confirmed it, and showed
what was still wrong: typing. With German numbers on screen, `12,50` was saved as 1250.00 and `1.234,50` as 1.23.

**Cause.** `<input type="number">` reads separators by the browser's language, not the app's setting, and drops the ones
it does not know without a word.

**Fix.** `AmountInput` (`src/components/ui/amount-input.tsx`) is a text box that reads and shows the chosen format
(`src/lib/amountText.ts`). Forms still hold plain decimals.

- The chosen format's separators win. Others are read only when they can mean one thing, so `12.50` works in German.
- Text that is no amount fails validation with an example, instead of becoming 0.
- Whole numbers (days, months, percent targets) stay number inputs. **Use `AmountInput` for anything with decimals.**

## Validation

- `pnpm lint`, `pnpm build` and `pnpm test` pass; `tests/amountText.test.mjs` is new.
- On local Supabase, typed and compared with the database: entry, transfer with fee and amount received, card payment,
  split, budget, goal, money added to a goal, account, loan purchase, alert threshold, and the rate in a CSV import.

## Backlog

- Date boxes are the browser's own and follow the browser's language, not the Settings format.
- Amounts saved wrongly before this fix are not corrected: they cannot be told apart from real ones.
- The amount received on a CSV transfer row was not tried in the browser.
- Not checked on a real phone.
