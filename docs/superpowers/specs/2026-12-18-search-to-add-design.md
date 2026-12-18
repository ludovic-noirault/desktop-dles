# Search to add design

Date: 2026-12-18. Status: approved by Ludo on 2026-12-18, with the builder's calls 1 to 6.

## Intent

Adding a game in Settings asks for a name and an `https://` URL the user has to find elsewhere. A user's
feedback, which Ludo shares: this is not friendly. Most games a player wants are on dles.gg, and the app
already reads the dles.gg catalog every day for the pick of the day and the starter pad.

This work turns the add form into a search field: the user types part of a name, picks a dles.gg game from
the suggestions, and the game joins the routine. Any other URL stays possible behind an "Add by URL" link
that shows the current name + URL form.

Who it serves: the public of `PRODUCT.md`, any dles player who installs the release, after the starter pad.

## Decided by Ludo

- Search by name over the dles.gg catalog (2026-12-18).
- Users can still add any URL they want, through an advanced mode (2026-12-18).
- Build: approach B, a custom combobox with the filtering in a pure module (2026-12-18).
- Look: direction B, "the printed index", chosen from two mockups (2026-12-18): an "Add a game" heading in
  condensed caps under a rule, a field framed in ink, suggestions read as an index with dot leaders, the
  active one on the reversed plate. `DESIGN.md` (Game search) describes it.

## Goals

1. In Settings, a search field replaces the name and URL fields under the games list.
2. Typing filters the dles.gg catalog by name, ignoring case and accents. Up to 8 suggestions show under
   the field, each with the game's name and its first category when known.
3. Choosing a suggestion (click, or arrows then Enter) adds the game at the end of the routine (added
   today, still to do), with its dles.gg name and URL. The field empties and keeps the focus.
4. A game already in the routine shows in the suggestions, muted, marked "Already in your list", and
   cannot be chosen. The match uses `gameUrlKey`, as the pick and the pad do.
5. An "Add by URL" link under the field shows the current name + URL form, with its `https://` validation.
6. When nothing matches, the list shows one line: "No game called "<query>" on dles.gg", with an action
   that opens the URL form with the name filled in from the query.
7. With dles.gg unreachable, the search runs over the shipped list (`STARTER_FALLBACK`, 16 games) and a
   line says the search is limited while offline. The URL form stays available.

## Non-goals

- A search field anywhere other than Settings (sidebar, empty state, starter pad).
- Browsing the catalog by category, or a "Browse" dialog.
- Changing the edit form: editing a game keeps its name and URL fields.
- A duplicate check in the URL form (the MVP spec says no duplicate check; that stays).
- Searching by description, category or synonym.

## Anti-goals

- The search sends a request to dles.gg per keystroke, or any request beyond the existing per-day home page.
- The UI builds or sends a URL to fetch. dles.gg is still read only through `dles_catalog`.
- The same game ends up twice in the routine through the search.
- A user who needs a game outside dles.gg cannot add it.
- The suggestions list covers a game webview (Settings shows none, keep it that way).

## Constraints

- Pure logic test-first (Vitest): the filter and ranking module under `src/dles/`.
- UI copy in English, in `src/strings.ts`. `.tsx` and `.css` edits load the `design` skill first and follow
  `DESIGN.md` (paper, ink, focus in ink, no shadow on controls, no opacity to mute text).
- The combobox follows the WAI-ARIA combobox pattern: `role="combobox"` on the input, `aria-expanded`,
  `aria-controls`, `aria-activedescendant`; a `role="listbox"` of `role="option"`; Escape closes the list,
  then clears the field.

## Approaches

| | How | Kept? |
|---|---|---|
| A. Native `<datalist>` | An `<input list>` fed with catalog names | No: no ranking, no "already in your list", rendering differs between WebKit and WebView2 (not verified) |
| B. Custom combobox | Input + listbox, filtering in a pure module | **Chosen** by Ludo |
| C. "Browse" dialog | A modal with the whole catalog, a filter, categories | No: heavier, and the starter pad already covers discovery |

## Builder's calls (Claude's, not Ludo's)

1. **Source.** `parseCatalog` (`allGames`) gives the full list. `parseLovedGames` gives the loved count and
   the categories; they join on `gameUrlKey`. Both come from the per-day home page cache of `dailyPick()`
   (`src/dles/dailyPick.ts`), through a new method next to `lovedGames`. No new Rust command.
2. **Ranking.** Name starts with the query, then a word of the name starts with it, then the name contains
   it. Ties by loved count, then by name. Matching runs on names normalised with NFD, diacritics stripped,
   lower case.
3. **Loading.** The catalog loads when Settings opens. Before it arrives, typing shows a "Loading dles.gg…"
   line; the URL link already works.
4. **Feedback after an add.** The new row appears at the end of the list above. A polite live region reads
   "<name> added". No toast.
5. **Advanced mode** is not remembered: it closes after a successful add and on leaving Settings.
6. **Strings.** "Add a game" (heading, added with the look above), "Search dles.gg" (placeholder and label), "Add by URL", "Already in your list" (reuses
   `strings.share.alreadyPresent`), the no-match line, the offline line, the loading line, the added line.

## Left to the builder

- The component split (`src/pages/settings/` for the combobox, `src/dles/` for the filter).
- The exact look of the list within `DESIGN.md`, and a `DESIGN.md` entry for it.
- Debounce or not: the catalog holds a few hundred names, filtering on each keystroke is fine unless measured
  otherwise.

## Checks

- Vitest: ranking order (prefix, word start, contains, loved ties), accent and case folding, the 8-result
  cap, "already in your list" by `gameUrlKey` (www, trailing slash), empty query, the join of catalog and
  loved list, the fallback list when the catalog is null.
- The project gates of `AGENTS.md` (`pnpm test`, `pnpm lint`, `pnpm build`, `cargo test`, `cargo clippy`).
- Manual checklist on macOS, run by Ludo: search "wor", add with the keyboard, add with the mouse, a game
  already in the list, no match then URL form prefilled, "Add by URL" with an invalid then a valid URL,
  Wi-Fi off, screen reader reads the options (VoiceOver), dark mode.

## Docs to update

- `2026-11-03-mvp-design.md`, scope line "Add a game with a name and an `https://` URL": a pointer here.
- `PRODUCT.md`, Capabilities, Settings page: search dles.gg to add, URL as advanced mode.
- `README.md`, features list.
- `DESIGN.md`, Components: the search field and its suggestions.

## Release

A `feat/*` branch: merging it releases the next minor version.
