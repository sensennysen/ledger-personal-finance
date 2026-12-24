# Retro: LED-391, one style for category icons

LED-364 drew the 17 emoji Ledger seeds as line icons and left any other emoji as it was. A list with a few categories of
the user's own then mixed grey line icons with colored emoji.

**Fix.** Every saved emoji is drawn as a line icon (`src/lib/categoryGlyph.ts`): listed ones by name, others by their
Unicode block, and a tag when nothing fits. The emoji picker is replaced by `IconPicker`, which offers the icons
themselves, for categories and savings goals. `emoji-picker-react` is gone.

- The database still keeps an emoji, so no migration and no change to saved data. Each icon saves the first emoji of its entry.
- Color stays where it means something: account tiles and the category color.
- To add an icon: one entry in `CATEGORY_GLYPHS` and its drawing in `category-icon.tsx`; the type check asks for the second.

## Validation

- `pnpm lint`, `pnpm build` and `pnpm test` pass.
- Local Supabase: nine pages, the category list of a new entry and both pickers show no emoji, in dark and light.
  Picking by mouse and by keyboard saves.

## Backlog

- In the picker only left and right arrows move, not up and down.
- Not checked on a real phone.
