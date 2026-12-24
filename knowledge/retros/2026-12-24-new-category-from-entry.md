# Retro: LED-392, add a category from an entry's category list

The category list of an entry ends with "New category". It opens the Categories page's own form over the entry; saving
selects the new category and leaves the rest of the entry as it was. New, edited and loan repayment entries share the list.

- The form moved out of `CategoriesPage` into `CategoryForm`, with its schema in `src/lib/categorySchema.ts`.
  `AddCategoryDialog` is the one way to add a category; the page uses it too.
- Only types the entry can use are offered, so the new category is always in the list it was added from.
- **A dialog with a form goes outside the other form's `<form>`.** React events bubble through its own tree, so the inner
  submit would save the entry.
- base-ui leaves out a nested dialog's backdrop. `DialogContent dimParent` brings it back.
- A sticky last row needs `scroll-pb-*` on the list, or it covers the option the arrow keys move to.

## Validation

- `pnpm lint`, `pnpm build` and `pnpm test` pass.
- Local Supabase, 1440 and 390 wide: add and save, a name in use, no name, Escape, offline and back, income, a list long
  enough to scroll, an edited entry, a loan repayment, and adding and editing from the Categories page.

## Backlog

- The lists in split, budgets, rules, CSV import, bulk edit and loan purchases do not have it.
- Not checked on a real phone.
