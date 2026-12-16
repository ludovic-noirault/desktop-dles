# Starter picks design

Date: 2026-12-16. Status: approved by Ludo on 2026-12-16.

## Intent

A new user installs the app and lands on a routine that is not theirs: the first migration seeds four games
(`src-tauri/migrations/001_init.sql`: Wordle, Scrandle, Videogamedle, Farflung). `PRODUCT.md` says the
opposite: "A new user arrives with no games and must get to a working routine without help." The app does
not help today. Settings asks for a name and a URL the user has to find elsewhere.

This work gives a fresh install an empty list and a short way to fill it: a pad of five games drawn from
dles.gg, three well known and two less known, shown one page at a time in the game panel. Each page can be
tried, added or swapped. Each added game joins the list in the sidebar while the user keeps choosing.

It is backlog item 9 of `2026-11-03-mvp-design.md`. That spec gets a pointer here. Who it serves: the small
public of `PRODUCT.md`, any dles player who finds the release on GitHub, including the friends Ludo shares
lists with. Ludo's own routine never sees it.

## Decided by Ludo

- A fresh install starts with no games. The four seeded games are removed, only on a database with no day
  history (2026-12-16, option A).
- Five suggestions: three well known, two more unusual. Each is added with one action and each can be
  swapped for another (backlog item 9, 2026-12-15).
- The suggestions show in an overlay; the user sees the list fill behind it (2026-12-16).
- The user can start with fewer than five games (2026-12-16).
- Design C of the choice page, "the tear-off pad": one page at a time in the game panel, the game's name in
  the place of the day number, "Add" tears the page off toward the list, "Another one" turns the page to
  another game, "Next" moves on without adding, stubs at the top of the pad count the pages (2026-12-16).
  Choice page: `~/.claude/cache/rendus/desktop-dles/starter-picks/designs.html` (local only).
- Each page shows the game's "loved" count on dles.gg (2026-12-16).
- Each page has a "Try" button that opens the game in the panel; the pad folds away during the trial
  (2026-12-16).
- Calls proposed by Claude and accepted by Ludo on 2026-12-16 ("ça me va"):
  1. The three well-known pages come first, then the two unusual ones.
  2. "Another one" draws another game of the same family. It never draws a game already shown in this pad,
     a game already in the routine, or today's pick.
  3. After the fifth page, a last page reads "Start with N games", or "Skip" when nothing was added. The
     stubs lead back to any page.
  4. During a trial, the panel header shows the game's name, its loved count, "Add" and "Back to the picks".
  5. "Skip" closes the pad for good. If the list is empty later, the empty state offers a "Show starter
     picks" link; the pad never reopens on its own.
  6. Offline or with dles.gg down, a small list shipped in the app replaces dles.gg, without loved counts.
  7. The loved count comes from the dles.gg home page the app already reads. No extra request.
- Build: extend the daily pick (shared catalog cache, trial webview, add path); seeds removed by a SQL
  migration (2026-12-16, "Vas y").

## Goals

1. A fresh install has no games and opens on the pad.
2. An existing install keeps its games and its history, and never sees the pad unless the user asks for it
   from the empty state.
3. The pad shows five pages in order: three well known, two unusual. Each page shows the family, its
   position ("3 of 5"), the game's name, its categories, its description and its loved count.
4. "Add" puts the game at the end of the routine (added today, still to do), shows it in the sidebar list
   right away, and tears the page off. "Another one" replaces the page with another game of the same
   family. "Next" moves to the following page. "Try" opens the game in the panel.
5. A last page offers "Start with N games" (N at least 1) or "Skip" (N = 0). "Skip" is also reachable from
   every page. Either one closes the pad for good.
6. Quitting the app with the pad open, with or without games added, shows the pad again at the next launch,
   with a fresh draw that excludes the games already in the routine.
7. With dles.gg unreachable, the pad still opens with games from the shipped list, without loved counts.
8. With the list empty after the pad was closed, the welcome in the panel offers "Show starter picks",
   which opens a fresh pad.

## Non-goals

- Personalised suggestions (by category, by language, by what the user already plays).
- A guided tour of the app, tooltips, or any onboarding step other than the pad.
- More than five pages, or a pad whose size the user chooses.
- Suggestions after the pad: today's pick of the day already covers discovery.
- Showing the pad to an existing user who did not ask for it.
- Backlog item 2 (share text, history view, editing past days): its own spec, next.

## Anti-goals

- An existing user loses a game, a day state or a streak.
- The app runs its own code in a game page. The security invariants of `AGENTS.md` hold: no script
  injected, the capability still targets `"webviews": ["ui"]` only, a trial loads only an `https://` URL.
- The pad or anything of it covers a game webview.
- The same game ends up twice in the routine (once from the pad, once from the pick of the day).
- The app waits on dles.gg before the pad can show, or shows an empty pad.
- Loud gamification: confetti, bounce, a celebration on "Start" (`DESIGN.md`).

## Constraints

- Pure logic is written test-first (Vitest): the parser of the loved list, the draw and the swap, the pad
  state, the migration (through `src/storage/testDb.ts`, which loads every migration file).
- SQL uses `?` placeholders. A migration is a new file registered in `src-tauri/src/lib.rs`, never an edit
  of an earlier one.
- dles.gg is read only through `dles_catalog` (the home page). No new Rust command, no URL sent from the UI.
- UI copy in English, in `src/strings.ts`. `.tsx` and `.css` edits load the `design` skill first. The pad
  follows `DESIGN.md`: paper, ink, the red rationed to its three uses, motion on paper only (150 to 560 ms,
  no bounce, a plain swap under reduced motion), focus in ink.
- Game webviews are native views drawn over the panel. While the pad is open, no game webview shows in the
  panel, even once games are in the routine. During a trial, the pad is not rendered.

## Approaches

1. **Extend the daily pick (chosen).** The parser of the loved list sits next to `parseCatalog` in
   `src/dles/catalog.ts` and reads the same home page HTML, through the per-day cache of `createDailyPick`
   (`src/dles/dailyPick.ts`). The trial reuses the pick's trial webview (`PICK_VIEW_ID`,
   `src/pages/routine/useGamePanel.ts`). The add reuses the routine's add path. One request to dles.gg,
   one trial webview, one add path.
2. A separate starter module with its own fetch and its own trial webview. Rejected: a second cache of the
   same page and a second trial label for the same job.
3. A list shipped in the app only. Rejected: no loved counts, and the list goes stale. It survives as the
   offline fallback (call 6).

Seeds: a SQL migration (chosen) over a check in TypeScript at each launch. The migration runs once and needs
no application code; the TypeScript check would run on every launch for a one-time case.

## Builder's calls (Claude's, not Ludo's)

- **Migration `004_starter.sql`.** In this order:
  1. Insert `('starter', 'due')` into `settings` when `day_status` has no row and `games` holds exactly the
     four seeded rows (same names and URLs as `001_init.sql`, no `removed_day`).
  2. Delete those four rows under the same condition.
  On a fresh install both run. On Ludo's database, which has history, neither does. A user who installed an
  earlier version and never answered a game gets the pad, which is intended. Rows in `daily_pick` or
  `daily_pick_skip` do not count as history. A user who renamed or replaced a seeded game falls
  outside the condition and keeps the list, which is intended. Reordering alone does not: the migration
  does not check `position`, so the four rows still match.
- **When the pad shows.** At launch, when `settings.starter` is `due`. "Start" and "Skip" set it to `done`.
  "Show starter picks" opens a pad without changing the key, and closing that pad leaves it `done`.
  A click on a game in the sidebar while the pad is open acts as Start (the key goes to `done`, the pad
  closes), then selects that game so it shows in the panel.
- **Menu during a trial.** The menu's next and previous are ignored during any trial (the pick of the day or
  a pad page), like finished and ignore: they moved the routine's selection behind the trial with no visible effect.
- **Known edge: Undo after a sidebar pick.** Undo on a pad page whose game was added through the sidebar
  pick removes the game, but the pick stays "added" for the day. The pick card does not come back until
  tomorrow.
- **Where the pad lives.** "Overlay" in Ludo's words means the pad takes the game panel's place, as in
  design C: nothing covers the sidebar, which stays live (list, pick, footer). No layer over the whole
  window.
- **Pad state.** Held in memory for the session (pages, current page, added and passed pages). Not stored:
  a relaunch draws again (goal 6). The stubs reflect this pad only; games added in an earlier run are in
  the routine and excluded from the draw, nothing more.
- **Loading.** The pad shows at once with a loading page ("Finding games…") while the catalog loads. After
  3 seconds without the loved list, or on a failure, it draws from the shipped list. Once drawn, pages never
  change under the user: a loved list that arrives late is ignored by that pad.
- **N.** "Start with N games" counts the active games in the routine, whatever run added them. The last
  page reads "Skip" only when the routine is empty.
- **Add and Undo from the pad.** "Add" calls `addGame` (today as `added_day`) then the routine refresh, the
  same calls as Settings. It never touches `daily_pick` or `daily_pick_skip`. "Undo" calls `removeGame` with
  today, the call Settings makes. The pad owns these calls through a small hook beside `useDailyPick`.
- **Loved list.** The home page carries a `games` array next to `allGames`, about 300 entries with `slug`,
  `name`, `url`, `description`, `categories` and `loved_by` (verified on 2026-12-16). Entries with an
  invalid slug, an empty name or a URL that fails `isValidGameUrl` are dropped, and duplicates by
  `gameUrlKey` keep the first. A page that lacks the array gives an empty list, which falls back to the
  shipped list (call 6).
- **Families.** Well known: the 20 entries with the highest `loved_by`. Unusual: the entries ranked 21 to
  120. Ties keep the page order. Each family draws without repeats within one pad.
- **Exclusions.** A draw skips games whose `gameUrlKey` is in the routine (active games), today's pick, and
  every game already shown in this pad. When a family runs out, "Another one" is disabled on its pages.
- **Shipped list.** `src/dles/starterFallback.ts`: 10 well-known and 6 unusual games, each with name,
  `https://` URL and categories, no description, no count. Its entries go through the same validation.
- **Description and categories.** Plain text from dles.gg, rendered as text, never as HTML. Up to three
  categories, joined with " · ". The description is clamped to five lines; "Try" shows the rest of the
  game.
- **Loved count.** "♥ 259 on dles.gg", the numeral in Barlow Condensed 800 per `DESIGN.md`. Hidden for
  shipped-list games.
- **Stubs.** Five stubs above the pad: torn off for an added page, ink for the current page, paper for the
  others. A stub is a button that goes to its page; an added page shows "Added" and "Undo" instead of
  "Add". "Undo" removes the game from the routine (the existing remove path, which keeps history: none
  exists for a game added a minute ago).
- **Tear.** The page tears off with the same paper motion as the end-of-day tear (`useTear.ts`, the tear
  in `DonePage.tsx`), then the next page shows. Under reduced motion, a plain swap.
- **Trial.** "Try" loads the page's URL in the pick's trial webview. The panel header shows the trial
  variant with the game's name, the loved count, "Add" and "Back to the picks". "Add" from the trial adds
  the game, returns to the pad on that page, and plays the tear. Starting a trial of today's pick from the
  sidebar while the pad is open folds the pad the same way; "Back" returns to it.
- **One trial webview.** `useGamePanel` ties the trial to `pick.url` today. Its trial target becomes a
  URL with its source (pick or pad), still in the single `game-0` webview. One trial at a time: starting
  one ends the other. A change of the sidebar pick ("Another one") during a pad trial does not end the pad
  trial.
- **Pick of the day.** It stays in the sidebar, as the empty-list call 15 of
  `2026-12-15-design-pass-design.md` keeps it. Adding it while the pad is open is allowed. The pad excludes
  the pick's slug when the pick is known at the time of a draw. The pick and the pad load in parallel, so
  the sidebar may show a game that is also a pad page; adding either one hides the pick (`visiblePick`) and
  removes nothing, and the pad then shows that page as added. No game ends up twice in the routine.
- **Shortcuts.** The routine shortcuts (`src/app/menuCommands.ts`) act on the current game; while the pad is
  open they do nothing, except the ones that do not touch the panel (Settings, window).
- **Settings.** Opening Settings while the pad is open is allowed; coming back shows the pad on the same
  page.
- **Copy** (in `src/strings.ts`): "Start your routine", "Well known", "Off the beaten path", "{n} of 5",
  "Add", "Added", "Undo", "Another one", "Next", "Try", "Back to the picks", "Start with {n} game(s)",
  "Skip", "♥ {n} on dles.gg", "Show starter picks".

## Left to the builder

- The exact layout of the pad inside the panel at small window sizes, within `DESIGN.md`.
- The component split under `src/pages/routine/` and `src/dles/`.
- The shipped list's 16 games, picked from the top of dles.gg on the day of the build.

## Checks

- Vitest: the loved-list parser against a fixture (a trimmed copy of the home page structure, no personal
  data); the draw, the swap and the exclusions; the pad state (add, undo, next, last page, start with N,
  skip); the fallback when the list is empty; the migration on a fresh database (no games, `starter` due),
  on a database with a day state (untouched), and on a database with a fifth game (untouched).
- The project gates of `AGENTS.md` (`pnpm test`, `pnpm lint`, `pnpm build`, `cargo test`, `cargo clippy`).
- A manual checklist on macOS in the plan's last task, run by Ludo, on a scratch database (the app quit and
  its database files moved aside, as in the design pass): fresh launch shows the pad; add, undo, another
  one, next, try and back; the list fills; start with 2; relaunch shows the routine; skip path; offline
  path (Wi-Fi off); empty list then "Show starter picks"; reduced motion; dark mode; then the real database
  put back and the app opening on Ludo's routine, unchanged.

## Docs to update

- `2026-11-03-mvp-design.md`, backlog item 9: a pointer to this spec.
- `2026-12-15-design-pass-design.md`, call 15: a pointer here, since the pad replaces the welcome on a
  fresh install.
- `PRODUCT.md`, Capabilities: the starter pad.

## Release

A `feat/*` branch: merging it releases the next minor version.
