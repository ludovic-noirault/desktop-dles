# Starter Picks Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A fresh install starts with no games and opens on a tear-off pad of five games from dles.gg (three well known, two unusual) that the user can try, add, swap or pass, while the sidebar list fills.

**Architecture:** A migration removes the four seeded games on a database with no history and marks the starter as due. The dles.gg home page, already fetched and cached per day by `createDailyPick`, gains a second parser for its `games` array with loved counts. Pure modules draw the pages and reduce the pad state; the pad's "added" state is derived from the routine, never stored. React stays thin: a `StarterPad` in the game panel, a trial header variant, and a generalised trial target in `useGamePanel` so pad and pick share the one `game-0` webview.

**Tech Stack:** Tauri 2.12, React 19 + TypeScript, TanStack Router, Vitest with `node:sqlite`, Biome, `lucide-react`.

**Spec:** `docs/superpowers/specs/2026-12-16-starter-picks-design.md`

## Global Constraints

- No game webview shows in the panel while the pad is open; during a pad trial the pad is not rendered. Nothing overlaps a game webview.
- No new Rust command. dles.gg is read only through `dles_catalog`. The UI never sends a URL to fetch.
- Capability target stays `"webviews": ["ui"]`. No script in a game page. A trial URL must pass `isValidGameUrl` (`src/routine/routine.ts`).
- Every URL from dles.gg or the shipped list goes through `isValidGameUrl` and `gameUrlKey` before it can be shown or added.
- Families: well known = the 20 entries with the highest `loved_by`; unusual = ranks 21 to 120. Ties keep page order.
- Pad: 3 well-known pages, then 2 unusual. Loading fallback after 3000 ms. Description clamped to 5 lines. Up to 3 categories joined with " · ".
- Settings key `starter`: `'due'` set only by migration 004; `'done'` set by Start and Skip.
- Pad adds go through `addGame(db, name, url, today)` and pad undos through `removeGame(db, id, today)`; never `daily_pick` or `daily_pick_skip`.
- Description and categories render as text, never HTML.
- UI copy in English in `src/strings.ts`. Load the `design` skill before editing `.tsx` or `.css`. Follow `DESIGN.md`: red only on the weekday, the ticks and Finished; motion on paper only, 150 to 560 ms, plain swap under `prefers-reduced-motion`; focus in ink; no shadow on controls.
- SQL uses `?` placeholders. New migration `004_starter.sql`, registered in `src-tauri/src/lib.rs` and `src/storage/testDb.ts`.
- Gates: `pnpm test && pnpm lint && pnpm build` and `(cd src-tauri && cargo test && cargo clippy -- -D warnings)`.
- Conventional commits, no tool attribution. Branch `feat/starter-picks`.

## Review Focus

1. **A double click on "Add"** (or Add in the trial header then on the page) must not add the game twice. Test `add is ignored while a write runs and on a page already in the routine` in Task 5.
2. **The sidebar pick is the same game as a pad page**, and the user adds it from the sidebar: the pad page must show as added and its "Add" must not run. Test `a page whose game is in the routine reads as added` in Task 4.
3. **dles.gg answers with a short `games` array** (fewer than 5 usable entries, or a family that runs dry): the pad must still show 5 pages. Test `a short loved list is topped up from the shipped list` in Task 4.
4. **The user removes a pad game in Settings, then comes back and clicks "Undo"**: nothing happens and the page reads as not added. Test `undo of a page whose game left the routine does nothing` in Task 5.
5. **React StrictMode mounts the pad twice**: one catalog request, one draw shown. Test `lovedGames and load share one catalog request` in Task 3, and the hook keeps the first resolved draw (Task 5 step 3).

---

### Task 1: Migration 004 and the starter setting

**Files:**
- Create: `src-tauri/migrations/004_starter.sql`, `src/storage/starterRepo.ts`, `src/storage/starterRepo.test.ts`
- Modify: `src-tauri/src/lib.rs` (migration list), `src/storage/testDb.ts`
- Modify: `src/storage/gamesRepo.test.ts`, `src/storage/dayRepo.test.ts`, `src/dles/dailyPick.test.ts` (tests that relied on the seeded games)
- Modify: `docs/superpowers/specs/2026-12-16-starter-picks-design.md` (status line), this plan (ticks)

**Interfaces:**
- Produces:
  - `export type StarterState = "due" | "done" | null;`
  - `export function getStarter(db: Db): Promise<StarterState>`
  - `export function setStarterDone(db: Db): Promise<void>` (upsert, same style as `setSidebarWidth`)
  - `createTestDb(options?: { beforeStarter?: string[] }): Db`: runs 001 to 003, then each statement of `beforeStarter`, then 004.
  - `export async function seedSampleGames(db: Db): Promise<void>` in `testDb.ts`: inserts the four games of `001_init.sql` with positions 0 to 3.

- [x] **Step 1: Commit the approved spec and this plan** on `feat/starter-picks`: set the spec status to "approved by Ludo on 2026-12-16", then `git commit -m "docs: starter picks spec and plan"`.
- [x] **Step 2: Write the failing tests** in `src/storage/starterRepo.test.ts`:
  - `a fresh database has no games and a due starter`: `listGames` is `[]`, `getStarter` is `"due"`.
  - `a database with a day answer keeps its games`: `beforeStarter: ["INSERT INTO day_status (game_id, day, status) VALUES (1, '2026-12-01', 'finished')"]` → 4 games, `getStarter` is `null`.
  - `a fifth game keeps the list`: one more `INSERT INTO games` → 5 games, `null`.
  - `a renamed seeded game keeps the list`: `UPDATE games SET name = 'My Wordle' WHERE id = 1` → 4 games, `null`.
  - `a removed seeded game keeps the list`: `UPDATE games SET removed_day = '2026-12-01' WHERE id = 1` → `null`, the 4 rows still exist.
  - `pick rows are not history`: one `INSERT INTO daily_pick` row and one `daily_pick_skip` row → 0 games, `"due"`.
  - `setStarterDone marks it done`: after it, `getStarter` is `"done"`, and calling it on a database with no `starter` row also gives `"done"`.
- [x] **Step 3: Run** `pnpm vitest run src/storage/starterRepo.test.ts`. Expected: FAIL (no module, no migration).
- [x] **Step 4: Write `004_starter.sql`** with exactly this logic, insert first:

```sql
INSERT INTO settings (key, value)
SELECT 'starter', 'due'
WHERE NOT EXISTS (SELECT 1 FROM day_status)
  AND (SELECT COUNT(*) FROM games) = 4
  AND (SELECT COUNT(*) FROM games
       WHERE removed_day IS NULL
         AND (name, url) IN (VALUES
           ('Wordle', 'https://www.nytimes.com/games/wordle'),
           ('Scrandle', 'https://scrandle.net'),
           ('Videogamedle', 'https://videogamedle.web.app'),
           ('Farflung', 'https://farflung.game'))) = 4;

DELETE FROM games WHERE EXISTS (SELECT 1 FROM settings WHERE key = 'starter');
```

  Register it as version 4, description `"starter"`, in `lib.rs` and in `testDb.ts`. Write `starterRepo.ts` and the `createTestDb` option.
- [x] **Step 5: Run** `pnpm vitest run src/storage`. Expected: the new tests PASS; tests that relied on the seeded games FAIL.
- [x] **Step 6: Call `seedSampleGames(db)`** right after `createTestDb()` in every failing test of `gamesRepo.test.ts`, `dayRepo.test.ts` and `dailyPick.test.ts`. No assertion changes.
- [x] **Step 7: Run** `pnpm test` and `(cd src-tauri && cargo test)`. Expected: all PASS.
- [x] **Step 8: Commit** `feat(storage): start a fresh install empty with a due starter`.

### Task 2: Loved-list parser

**Files:**
- Modify: `src/dles/catalog.ts`, `src/dles/catalog.test.ts`, `src/dles/fixtures/home.html`

**Interfaces:**
- Consumes: `isValidGameUrl`, `gameUrlKey`, the private `flightText` and `sliceArray` of `catalog.ts`.
- Produces:
  - `export type LovedGame = CatalogGame & { description: string | null; categories: string[]; loved: number };`
  - `export function parseLovedGames(html: string): LovedGame[]`: sorted by `loved` descending, ties in page order.

- [x] **Step 1: Extend `home.html`.** Add a push holding `"games":[...]` before `allGames`, with: Wordle (`loved_by` 259, `categories` `"Logic, Words, Wordle & co., NYT"`), Globle (179), an entry with an `http://` URL, an entry whose URL has Globle's key, an entry with `loved_by` missing, an entry with a `description` of `null`. Keep the existing `allGames` entries untouched.
- [x] **Step 2: Write the failing tests:**
  - `parseLovedGames reads loved counts, categories and descriptions`: Wordle first with `loved: 259`, `categories: ["Logic", "Words", "Wordle & co.", "NYT"]`.
  - `parseLovedGames drops invalid URLs and duplicate keys, keeping the first`.
  - `parseLovedGames reads a missing loved_by as 0 and a null description as null`.
  - `parseLovedGames sorts by loved, ties in page order`.
  - `parseLovedGames returns [] without a games array`, using a page with only `allGames`: the `"games":[` marker must not match inside `"allGames":[`.
  - `parseCatalog is unchanged by the games array`: the existing `parseCatalog` assertions still pass on the extended fixture.
- [x] **Step 3: Run** `pnpm vitest run src/dles/catalog.test.ts`. Expected: FAIL.
- [x] **Step 4: Implement `parseLovedGames`** next to `parseCatalog`, failing closed like it (any parse error gives `[]`). Same slug, name and URL rules as `parseCatalog`.
- [x] **Step 5: Run** the same command. Expected: PASS.
- [x] **Step 6: Commit** `feat(dles): parse loved counts from the dles.gg home page`.

### Task 3: One catalog request for the pick and the pad

**Files:**
- Modify: `src/dles/dailyPick.ts`, `src/dles/dailyPick.test.ts`

**Interfaces:**
- Consumes: `parseLovedGames`, `LovedGame` (Task 2).
- Produces: `createDailyPick(deps)` gains `lovedGames(day: string): Promise<LovedGame[] | null>`; null on a fetch failure, like `catalogFor`.

- [x] **Step 1: Write the failing tests:**
  - `lovedGames and load share one catalog request`: with a counting `fetchCatalog`, `Promise.all([api.load(day, []), api.lovedGames(day)])` calls it once.
  - `lovedGames is null when the catalog fetch fails, and the next call asks again`.
- [x] **Step 2: Run** `pnpm vitest run src/dles/dailyPick.test.ts`. Expected: FAIL.
- [x] **Step 3: Cache the raw HTML promise per day** instead of the parsed catalog; `catalogFor` and `lovedGames` each parse from it. The failure rule of the current cache stays.
- [x] **Step 4: Run** the same command. Expected: PASS, the existing tests included.
- [x] **Step 5: Commit** `refactor(dles): share the day's catalog page between the pick and the pad`.

### Task 4: Drawing the pad

**Files:**
- Create: `src/dles/starter.ts`, `src/dles/starter.test.ts`, `src/dles/starterFallback.ts`

**Interfaces:**
- Consumes: `LovedGame`, `gameUrlKey`, `isValidGameUrl`.
- Produces:
  - `export type Family = "known" | "unusual";`
  - `export type StarterGame = { name: string; url: string; description: string | null; categories: string[]; loved: number | null; family: Family };`
  - `export type StarterSource = Record<Family, StarterGame[]>;`
  - `export const FAMILY_SIZES = { known: 20, unusual: 100 } as const;` and `export const PAD_LAYOUT: Family[] = ["known", "known", "known", "unusual", "unusual"];`
  - `export function sourceFromLoved(loved: LovedGame[]): StarterSource`
  - `export const STARTER_FALLBACK: StarterSource` in `starterFallback.ts`: 10 known, 6 unusual, `loved: null`, `description: null`.
  - `export function drawPad(source: StarterSource, exclude: ReadonlySet<string>, rng?: () => number): StarterGame[]`: `exclude` holds URL keys (routine games and today's pick). Fills each slot of `PAD_LAYOUT` from its family, without repeats; a slot its family cannot fill takes a game of that family from `STARTER_FALLBACK`, then of the other family.
  - `export function swapGame(source: StarterSource, family: Family, exclude: ReadonlySet<string>, rng?: () => number): StarterGame | null`: `exclude` also holds every key shown in this pad.
  - `export function isAdded(page: StarterGame, routine: Game[]): boolean`: by URL key.

- [x] **Step 1: Write the failing tests:**
  - `sourceFromLoved splits the top 20 from ranks 21 to 120`, on 130 generated entries: 20 known, 100 unusual, rank 121 dropped.
  - `drawPad lays out three known then two unusual`.
  - `drawPad skips excluded keys and never repeats a game`.
  - `a short loved list is topped up from the shipped list`: 3 loved entries in total → 5 pages, the fallback ones with `loved: null`.
  - `swapGame stays in its family and returns null when the family is exhausted`.
  - `a page whose game is in the routine reads as added`, with the routine URL spelled differently (`www.`, trailing `/`).
  - `every shipped game has a valid https URL and a unique key`, with 10 known and 6 unusual.
- [x] **Step 2: Run** `pnpm vitest run src/dles/starter.test.ts`. Expected: FAIL.
- [x] **Step 3: Implement `starter.ts`** with an injectable `rng` (default `Math.random`), as `drawPick` does. **Write `starterFallback.ts`** from the top of dles.gg's `games` array on the day of the build: 10 games from the top 20, 6 from ranks 21 to 120, names, URLs and up to 3 categories copied, no description, no count.
- [x] **Step 4: Run** the same command. Expected: PASS.
- [x] **Step 5: Commit** `feat(dles): draw the starter pad`.

### Task 5: Pad state and loading

**Files:**
- Create: `src/dles/starterPad.ts`, `src/dles/starterPad.test.ts`, `src/dles/useStarter.ts`

**Interfaces:**
- Consumes: Task 1 repo, Task 3 `lovedGames`, Task 4 functions, `addGame`, `removeGame`, `useRoutine().refresh`, `dayKey` as Settings uses it.
- Produces:
  - `export type PadState = { status: "loading" } | { status: "ready"; pages: StarterGame[]; current: number; shown: ReadonlySet<string>; fromDles: boolean };` where `current === pages.length` is the last page.
  - `export type PadAction = { type: "loaded"; pages: StarterGame[]; fromDles: boolean } | { type: "goto"; index: number } | { type: "next" } | { type: "swapped"; index: number; game: StarterGame };`
  - `export function padReducer(state: PadState, action: PadAction): PadState`: `loaded` is ignored once ready (a second StrictMode load never replaces shown pages); `next` after a page moves on, up to the last page.
  - `export function canAdd(page: StarterGame, routine: Game[], busy: boolean): boolean` and `export function gameToUndo(page: StarterGame, routine: Game[]): Game | null`.
  - `export function loadSource(lovedGames: () => Promise<LovedGame[] | null>, timeoutMs?: number): Promise<{ source: StarterSource; fromDles: boolean }>`: default 3000 ms; fallback on null, on `[]` and on timeout.
  - `export function useStarter(routine: Game[], pickUrl: string | null)` in `useStarter.ts`, returning `{ open: boolean; state: PadState; busy: boolean; add(index: number): Promise<void>; undo(index: number): Promise<void>; next(): void; goto(index: number): void; another(index: number): void; finish(): Promise<void>; reopen(): void }`. `open` starts from `getStarter(db) === "due"`; `finish` (Start and Skip) calls `setStarterDone` and closes; `reopen` opens a fresh pad without touching the key.

- [x] **Step 1: Write the failing tests** in `starterPad.test.ts`:
  - `loadSource uses dles.gg when it answers in time`.
  - `loadSource falls back on null, on an empty list, and after 3000 ms` (fake timers for the last one; a list resolving at 3500 ms is ignored).
  - `padReducer ignores a second load once ready`.
  - `padReducer next stops on the last page and goto reaches any page`.
  - `padReducer swapped replaces one page and adds its key to shown`.
  - `add is ignored while a write runs and on a page already in the routine`: test the guard as a pure function `export function canAdd(page: StarterGame, routine: Game[], busy: boolean): boolean`.
  - `undo of a page whose game left the routine does nothing`: `export function gameToUndo(page: StarterGame, routine: Game[]): Game | null` returns `null`.
- [x] **Step 2: Run** `pnpm vitest run src/dles/starterPad.test.ts`. Expected: FAIL.
- [x] **Step 3: Implement `starterPad.ts`**, then the thin `useStarter.ts`: it loads once per open, draws with `exclude` = routine keys plus the pick's key, adds and undoes through the repo then `refresh()`, and moves to the next page after an add. "Add" from a trial uses the same `add`.
- [x] **Step 4: Run** `pnpm test`. Expected: PASS.
- [x] **Step 5: Commit** `feat(dles): starter pad state and loading`.

### Task 6: One trial webview for the pick and the pad

**Files:**
- Modify: `src/pages/routine/useGamePanel.ts`, `src/pages/RoutinePage.tsx`, `src/pages/routine/PanelHeader.tsx`, `src/strings.ts`

**Interfaces:**
- Consumes: `useStarter` (Task 5).
- Produces:
  - `export type TrialTarget = { source: "pick" | "pad"; name: string; url: string };`
  - `useGamePanel` takes `trial: TrialTarget | null` and `padOpen: boolean` in place of deriving the trial from `pick`. It returns `showTrial`, `hasPanel` (false while `padOpen` and no trial), `reloadCurrent`, `panelRef`.
  - `PanelHeader` gains `kind: "pad-trial"` with `name`, `url`, `loved: number | null`, `busy`, `onAdd()`, `onBack()`.

- [x] **Step 1: Move the trial state up** to `RoutinePage` as one `TrialTarget | null`. The rule "a vanished or replaced pick ends its trial" applies to `source: "pick"` only; a change of the pick during a pad trial leaves it alone. One trial at a time: setting a target replaces the other.
- [x] **Step 2: Add the `pad-trial` header**: position slot reads `strings.starter.trying`, then the name, the host, `strings.starter.loved(n)` when `loved` is not null, Reload, "Add" (`strings.starter.add`, or `strings.starter.added` disabled when already in the routine) and "Back to the picks". Load the `design` skill first.
- [x] **Step 3: Menu context.** While the pad is open and no trial runs, `useMenuCommands` gets `hasGame: false`.
- [x] **Step 4: Run** `pnpm test && pnpm lint && pnpm build`. Expected: PASS. The pick trial behaves as before (checked in Task 8).
- [x] **Step 5: Commit** `refactor(routine): one trial target for the pick and the pad`.

### Task 7: The pad on screen

**Files:**
- Create: `src/pages/routine/StarterPad.tsx` (not `src/dles/`: it would collide with `starterPad.ts` on macOS's case-insensitive disk), `src/dles/StarterProvider.tsx` (mounted above the router in `src/main.tsx`, because Settings unmounts the routine page)
- Modify: `src/pages/RoutinePage.tsx`, `src/pages/routine/PanelHeader.tsx`, `src/dles/useStarter.ts`, `src/dles/starterPad.ts`, `src/strings.ts`, `src/styles.css`, `src/tokens.css` (`--desk`), `src/theme/contrast.test.ts` (desk pairs)

**Interfaces:**
- Consumes: `useStarter` (Task 5), `TrialTarget` (Task 6).
- Produces: `StarterPad` props `{ state: PadState; routine: Game[]; busy: boolean; onAdd(i): void; onUndo(i): void; onNext(): void; onGoto(i): void; onAnother(i): void; onTry(i): void; onStart(): void; onSkip(): void }`.

- [x] **Step 1: Load the `design` skill**, then build `StarterPad` after design C of `~/.claude/cache/rendus/desktop-dles/starter-picks/designs.html`: title row "Start your routine" with Skip; five stubs (torn off for an added page, ink for the current one, paper otherwise; each a button with an accessible name "Page n"); the page stack; the sheet with family and position, the name in Barlow Condensed 800 at the day-number scale (shrinking for long names), categories, a dotted perforation, the description clamped to 5 lines, the loved line, and the actions Try, Add (or Added and Undo), Another one (disabled when `swapGame` gives null), Next. The last page: "Start with {n} games" (`n` = routine size) or "Skip" when the routine is empty. Loading page: "Finding games…".
- [x] **Step 2: Copy in `src/strings.ts`**, under `starter`: `title: "Start your routine"`, `known: "Well known"`, `unusual: "Off the beaten path"`, `position: (n, total) => \`${n} of ${total}\``, `add: "Add"`, `added: "Added"`, `undo: "Undo"`, `another: "Another one"`, `next: "Next"`, `try: "Try"`, `back: "Back to the picks"`, `start: (n) => n === 1 ? "Start with 1 game" : \`Start with ${n} games\``, `skip: "Skip"`, `loved: (n) => \`♥ ${n} on dles.gg\``, `loading: "Finding games…"`, `reopen: "Show starter picks"`, `trying: "Starter pick"`, `page: (n) => \`Page ${n}\``.
- [x] **Step 3: The tear.** "Add" plays the sheet's `tear-off` motion of `styles.css`, then shows the next page; under reduced motion, a plain swap. "Another one" turns the page (the pick card's page-turn, 240 ms).
- [x] **Step 4: Wire `RoutinePage`**: when `useStarter().open`, the pad replaces the welcome and any game panel; a pad trial folds it; the welcome of an empty routine gains a `reopen` button; Settings and back keep the pad on its page (the hook lives in `RoutineProvider` if the route unmounts `RoutinePage`; check this before choosing).
- [x] **Step 5: Run** `pnpm test && pnpm lint && pnpm build`. Expected: PASS.
- [x] **Step 6: Commit** `feat(routine): the starter pad`.

### Task 8: Docs, gates and the manual check

**Files:**
- Modify: `docs/superpowers/specs/2026-11-03-mvp-design.md` (backlog item 9 points here), `docs/superpowers/specs/2026-12-15-design-pass-design.md` (call 15 points here), `PRODUCT.md` (Capabilities: the starter pad), `DESIGN.md` (Components: the starter pad), this plan (ticks)

- [x] **Step 1: Update the four docs**, one or two lines each.
- [x] **Step 2: Run every gate**: `pnpm test && pnpm lint && pnpm build` and `(cd src-tauri && cargo test && cargo clippy -- -D warnings)`. Expected: all PASS.
- [x] **Step 3: Ludo runs the macOS checklist** with `pnpm tauri dev`, the app quit and `desktop-dles.db` with its `-wal` and `-shm` files moved out of `~/Library/Application Support/io.github.ludovicnoirault.desktopdles/` first. Each item ticked here by him:
  - [x] Fresh launch: the pad shows "Finding games…", then three well-known pages and two unusual, each with categories, description and a loved count.
  - [x] Add tears the page off and the game appears in the sidebar list; Undo takes it back out.
  - [x] Another one turns the page to a game of the same family; Next moves on; the stubs lead back to any page.
  - [x] Try shows the game in the panel with the pad folded; Add from the header adds it and returns to the pad; Back to the picks returns without adding.
  - [x] Adding today's pick from the sidebar while the pad shows the same game: the page reads Added.
  - [x] With the pad open and games in the list, clicking a game closes the pad and opens that game.
  - [x] Start with 2 games: the routine opens on its first game; a relaunch opens the routine, not the pad.
  - [x] Quit with the pad open and one game added: the relaunch shows a new pad, without that game.
  - [x] Skip with nothing added: the welcome shows "Show starter picks", which opens a new pad.
  - [x] Wi-Fi off before launch: `StartupGate` first shows the offline page; after "Continue anyway" the pad opens on shipped games, without loved counts.
  - [x] Reduced motion: every motion is a plain swap. Dark mode reads well. Keyboard: Tab reaches every control with an ink focus ring.
  - [x] Quit, put the three database files back, launch: Ludo's routine and streaks are unchanged and no pad shows.
  - Checked by Ludo on macOS, 2026-12-16: all twelve items pass. The "N added" label, the stub edge and the dark sheet are kept as built.
- [ ] **Step 4: Commit** `docs: record the starter picks check`, then `/reviewee` and `open-pr`.
