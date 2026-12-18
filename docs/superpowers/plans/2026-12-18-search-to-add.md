# Search to Add Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** In Settings, a search field over the dles.gg catalog replaces the name + URL form, which stays reachable behind "Add by URL".

**Architecture:** A pure module `src/dles/search.ts` builds the searchable list (catalog joined with the loved list, or the shipped fallback) and ranks suggestions. `createDailyPick` gains `searchSource(day)` on top of its per-day home page cache, so no new request. A `GameSearch` combobox in `src/pages/settings/` renders the suggestions; `SettingsPage` owns the writes, the URL form toggle and the live announcement.

**Tech Stack:** Tauri 2.12, React 19 + TypeScript, Vitest, Biome, `lucide-react`.

**Spec:** `docs/superpowers/specs/2026-12-18-search-to-add-design.md`

## Global Constraints

- No new Rust command. dles.gg is read only through `dles_catalog`, through the per-day cache of `createDailyPick` (`src/dles/dailyPick.ts`). The UI never sends a URL to fetch.
- Every URL shown or added goes through `gameUrlKey` (`src/dles/catalog.ts`), which already rejects anything `isValidGameUrl` refuses.
- Up to 8 suggestions (`SEARCH_LIMIT = 8`). Matching ignores case and accents (NFD, combining marks stripped, lower case).
- Ranking: name starts with the query, then a word of the name starts with it, then the name contains it. Ties: loved count descending, then name (`localeCompare`).
- A game already in the routine (same `gameUrlKey`) shows, muted, marked with `strings.share.alreadyPresent`, and cannot be chosen.
- Adds go through `addGame(db, name, url, today)` (`src/storage/gamesRepo.ts`) inside `SettingsPage`'s `write`, so the existing in-flight guard applies.
- The edit form and the URL validation of the URL form do not change. No duplicate check in the URL form.
- UI copy in English in `src/strings.ts`. Load the `design` skill before editing `.tsx` or `.css`. Follow `DESIGN.md`: focus in ink, no shadow on controls, no opacity to mute text, disabled = dashed `--disabled-border` and muted ink.
- WAI-ARIA combobox pattern: `role="combobox"`, `aria-expanded`, `aria-controls`, `aria-activedescendant`, `aria-autocomplete="list"`; a `role="listbox"` of `role="option"`; disabled options carry `aria-disabled="true"`.
- Gates: `pnpm test && pnpm lint && pnpm build` and `(cd src-tauri && cargo test && cargo clippy -- -D warnings)`.
- Conventional commits, no tool attribution. Branch `feat/search-to-add`.

## Review Focus

1. dles.gg changes its page and `parseCatalog` returns `[]`: the search must fall back to the shipped list, not find nothing forever. Test in Task 1 (`buildSearchSource([], [])` is limited).
2. A routine game saved under another form of the same URL (`www.`, trailing slash, `/index.html`) must show as already in the list. Test in Task 1.
3. A query with regex characters (`(`, `+`, `.`, `\`) must not throw and must match literally. Test in Task 1.
4. Two catalog games with the same name and different URLs must both show, and React must key them apart (key = `gameUrlKey`). Test in Task 1.
5. A fast double Enter or double click on a suggestion must add the game once. `GameSearch` ignores a choice while `busy` or while its own add is pending; manual check in Task 4.

---

### Task 1: Search source and ranking

**Files:**
- Create: `src/dles/search.ts`
- Test: `src/dles/search.test.ts`

**Interfaces:**
- Consumes: `CatalogGame`, `LovedGame`, `gameUrlKey` from `src/dles/catalog.ts`; `STARTER_FALLBACK` from `src/dles/starterFallback.ts`; `Game` from `src/routine/types.ts`.
- Produces:
  - `export const SEARCH_LIMIT = 8`
  - `export type SearchGame = { name: string; url: string; category: string | null; loved: number }`
  - `export type SearchSource = { games: SearchGame[]; limited: boolean }`
  - `export type Suggestion = SearchGame & { key: string; inRoutine: boolean }`
  - `export function buildSearchSource(catalog: CatalogGame[] | null, loved: LovedGame[] | null): SearchSource`
  - `export function searchGames(query: string, source: SearchGame[], routine: Game[], limit?: number): Suggestion[]`

- [x] **Step 1: Write the failing tests** in `src/dles/search.test.ts`, with inline arrays (no fixture):
  - `buildSearchSource joins category and loved count on gameUrlKey`: catalog `Wordle` at `https://www.nytimes.com/games/wordle/index.html`, loved entry at `https://nytimes.com/games/wordle` with `categories: ["Logic", "Words"]`, `loved: 259` → `{ name: "Wordle", category: "Logic", loved: 259 }`, `limited: false`.
  - `buildSearchSource keeps a catalog game missing from the loved list` → `category: null`, `loved: 0`.
  - `buildSearchSource falls back to the shipped list when the catalog is null or empty`: for `null` and for `[]`, `limited: true` and `games.length === STARTER_FALLBACK.known.length + STARTER_FALLBACK.unusual.length`, each with `loved: 0` and `category` = its first category or `null`.
  - `searchGames returns nothing for an empty or blank query`: `""` and `"   "` → `[]`.
  - `searchGames ranks prefix, then word start, then contains`: source `["Crossword", "Wordle", "Daily Word", "Swords"]` (loved all 0), query `"word"` → names `["Wordle", "Daily Word", "Crossword", "Swords"]` (Crossword and Swords tie on rank 2, name order).
  - `searchGames breaks ties by loved count, then name`: `"Worldle"` loved 10 and `"Wordle"` loved 300, query `"wor"` → `["Wordle", "Worldle"]`; equal loved → name order.
  - `searchGames ignores case and accents`: `"Pokédoku"` matches `"POKEDO"` and `"pokédo"`.
  - `searchGames caps at SEARCH_LIMIT`: 12 games named `"Game 1"`… → 8 results; `limit` 3 → 3.
  - `searchGames matches regex characters literally`: `"C++ Quiz"` matches `"c++"`; `"("` and `"\\"` return `[]` without throwing.
  - `searchGames marks games already in the routine by gameUrlKey`: routine game URL `https://globle-game.com/game/` vs source `https://www.globle-game.com/game` → `inRoutine: true`; a routine game with URL `"not a url"` matches nothing and does not throw.
  - `searchGames keeps two games with the same name apart`: two `"Wordle"` at different hosts → 2 suggestions with different `key`.
- [x] **Step 2: Run** `pnpm vitest run src/dles/search.test.ts`. Expected: FAIL, module not found.
- [x] **Step 3: Implement `buildSearchSource` and `searchGames` in `src/dles/search.ts`.** Fold with `s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase()`, query trimmed first. Word start = an occurrence at index `i > 0` where the folded character at `i - 1` is not `/[\p{L}\p{N}]/u`. Use `startsWith` and `indexOf`, never a `RegExp` built from the query. A source entry whose URL gives a null `gameUrlKey` is dropped. `key` is the `gameUrlKey`.
- [x] **Step 4: Run** `pnpm vitest run src/dles/search.test.ts`. Expected: PASS.
- [x] **Step 5: Commit** `feat(dles): rank dles.gg games by name for search`.

### Task 2: `searchSource` on the daily pick

**Files:**
- Modify: `src/dles/dailyPick.ts` (the returned object, next to `lovedGames`)
- Test: `src/dles/dailyPick.test.ts` (new `describe("searchSource")`)

**Interfaces:**
- Consumes: `buildSearchSource`, `SearchSource` from Task 1; `homeFor`, `parseCatalog`, `parseLovedGames` already in `dailyPick.ts`.
- Produces: `searchSource(day: string): Promise<SearchSource>` on the object `createDailyPick` returns. It never rejects.

- [x] **Step 1: Write the failing tests**, with the existing `setup()` and `home.html` fixture:
  - `searchSource and load share one catalog request`: `Promise.all([dles.load(day, []), dles.searchSource(day)])` → `fetchCatalog` called once.
  - `searchSource joins the loved list`: the `Wordle` entry has `category: "Logic"` and `loved: 259`, `limited: false`.
  - `searchSource falls back, limited, when the fetch fails, and the next call asks again`: `fetchCatalog` rejects once then resolves `home` → first call `limited: true`, second `limited: false`.
- [x] **Step 2: Run** `pnpm vitest run src/dles/dailyPick.test.ts`. Expected: FAIL, `searchSource` is not a function.
- [x] **Step 3: Implement `searchSource(day)`**: `homeFor(day)`, then `buildSearchSource(parseCatalog(html), parseLovedGames(html))`; on rejection, `buildSearchSource(null, null)`.
- [x] **Step 4: Run** `pnpm vitest run src/dles/dailyPick.test.ts`. Expected: PASS.
- [x] **Step 5: Commit** `feat(dles): serve the search list from the daily catalog cache`.

### Task 3: Keyboard moves over the suggestions

**Files:**
- Create: `src/pages/settings/activeOption.ts`
- Test: `src/pages/settings/activeOption.test.ts`

**Interfaces:**
- Produces: `export function nextActive(disabled: readonly boolean[], current: number, step: 1 | -1): number`. Returns the next enabled index in the step's direction, wrapping around; from `current === -1`, step 1 gives the first enabled, step -1 the last; `-1` when none is enabled.

- [x] **Step 1: Write the failing tests**:
  - `[false, false, false]`: `(-1, 1)` → 0, `(2, 1)` → 0, `(-1, -1)` → 2, `(0, -1)` → 2.
  - `[false, true, false]`: `(0, 1)` → 2, `(2, -1)` → 0.
  - `[true, true]`: `(-1, 1)` → -1. `[]`: `(-1, 1)` → -1.
- [x] **Step 2: Run** `pnpm vitest run src/pages/settings/activeOption.test.ts`. Expected: FAIL.
- [x] **Step 3: Implement `nextActive`.**
- [x] **Step 4: Run** the same command. Expected: PASS.
- [x] **Step 5: Commit** `feat(settings): keyboard moves that skip unavailable suggestions`.

### Task 4: The search field in Settings

**Files:**
- Create: `src/pages/settings/GameSearch.tsx`
- Modify: `src/pages/SettingsPage.tsx` (the add form, around the `<form onSubmit={onAdd}>` block and `onAdd`), `src/strings.ts` (`settings.search`), `src/styles.css` (after the `.settings-scroll > form` rules)

**Interfaces:**
- Consumes: `searchGames`, `SearchSource`, `Suggestion` (Task 1); `dailyPick().then((api) => api.searchSource(day))` (Task 2, `dailyPick` from `src/dles/useDailyPick.ts`); `nextActive` (Task 3); `useRoutine().state.day`.
- Produces: `GameSearch` props `{ games: Game[]; busy: boolean; onAdd: (name: string, url: string) => Promise<boolean>; onAddByUrl: (name: string) => void }`.

- [x] **Step 1: Load the `design` skill.**
- [x] **Step 2: Copy in `src/strings.ts`**, under `settings.search`: `label: "Search dles.gg"`, `addByUrl: "Add by URL"`, `noMatch: (query: string) => \`No game called "${query}" on dles.gg\``, `noMatchAction: "Add it by URL"`, `loading: "Loading dles.gg…"`, `limited: "dles.gg is out of reach. Searching the games shipped with the app."`, `added: (name: string) => \`${name} added\``.
- [x] **Step 3: Build `GameSearch`.** It loads the source once on mount for `state.day`. Under the input (placeholder and `aria-label` = `label`), while the query is not blank and the list is open: the loading line before the source arrives; else the listbox of `searchGames(query, source.games, games)` (each option: name, then the category in muted ink; an `inRoutine` option muted with `alreadyPresent` and `aria-disabled`); else, with no suggestion, the `noMatch` line and a `noMatchAction` button calling `onAddByUrl(query.trim())`. The `limited` line shows under the field whenever the source is limited and the query is not blank. Keys: ArrowDown / ArrowUp through `nextActive`, Enter chooses the active option, Escape closes the list, a second Escape clears the query. Typing resets the active option to -1 and reopens the list. Option clicks use `onMouseDown` `preventDefault` so the input keeps the focus. A choice calls `onAdd(name, url)` only when not `busy` and no add of its own is pending; on `true` the query empties and the focus stays in the input. Option ids come from `useId()` and the suggestion `key`.
- [x] **Step 4: Wire `SettingsPage`.** The `GameSearch` replaces the add form at the same place. Its `onAdd` runs `write((db) => addGame(db, name, url, dayKey(new Date())))` and, on success, sets the announcement `search.added(name)`. Below it, an `addByUrl` button toggles `advanced`; `onAddByUrl(name)` sets the URL form's name and opens it. The URL form is the current one, shown only when `advanced`; opening it focuses its name field; a successful URL add closes it and announces too. The announcement renders in a `<p className="sr-only" role="status">`. `advanced` is plain component state, so leaving Settings resets it.
- [x] **Step 5: Style the field and the list** in `src/styles.css`: the list sits in the flow under the field (no overlay, no shadow), hairline-separated rows on paper, the active option in ink on paper, muted rows in `--muted` ink without opacity.
- [x] **Step 6: Run** `pnpm test && pnpm lint && pnpm build`. Expected: PASS.
- [x] **Step 7: Commit** `feat(settings): search dles.gg to add a game`.

### Task 5: Docs, gates and the manual check

**Files:**
- Modify: `docs/superpowers/specs/2026-11-03-mvp-design.md` (scope line "Add a game with a name and an `https://` URL" points to the search spec), `PRODUCT.md` (Capabilities, Settings page), `README.md` (features list), `DESIGN.md` (Components: the search field and its suggestions), this plan (ticks)

- [x] **Step 1: Update the four docs**, one or two lines each.
- [x] **Step 2: Run every gate**: `pnpm test && pnpm lint && pnpm build` and `(cd src-tauri && cargo test && cargo clippy -- -D warnings)`. Expected: all PASS.
- [x] **Step 3: Ludo runs the macOS checklist** with `pnpm tauri dev`. Each item ticked here by him:
  - [x] Type "wor": suggestions appear, Wordle first if it ranks first, with categories.
  - [x] ArrowDown then Enter adds the game: its row appears at the end of the list, the field empties and keeps the focus.
  - [x] Click on a suggestion adds it. A fast double click or double Enter adds it once.
  - [x] A game already in the list shows muted, "Already in your list", and neither click nor Enter adds it; arrows skip it.
  - [x] Escape closes the list, a second Escape clears the field.
  - [x] A query with no match shows the line and "Add it by URL", which opens the URL form with the name filled in.
  - [x] "Add by URL": an `http://` address shows the error; an `https://` one adds the game and the form closes.
  - [x] Wi-Fi off, app relaunched past the offline page: Settings shows the limited line and finds a shipped game.
  - [x] VoiceOver reads the field as a combobox, the options with their position, and "<name> added" after an add.
  - [x] Dark mode reads well; focus rings are ink.
  - Reported by Ludo on macOS, 2026-12-18: "c'est validé niveau fonctionnel", then the design pass
    (direction B, the printed index, chosen from `~/.claude/cache/rendus/desktop-dles/search-to-add/design.html`,
    local only) "c'est validé". The items were not reported one by one.
- [x] **Step 4: Commit** `docs: record the search to add check`, then `/reviewee` and `open-pr`.
