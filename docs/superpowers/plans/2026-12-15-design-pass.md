# Design Pass Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [x]`) syntax for tracking.

**Goal:** Rebuild every surface of Desktop Dles in the page-a-day tear-off calendar world and fix the six findings of the 2026-12-15 critique (end moment, keyboard, contrast, empty list, labels, safety nets).

**Architecture:** Pure day logic (outcome of the day, tomorrow's date, ended streak, restore of a removed game) is added test-first to `src/routine/` and `src/storage/`. Colour lives in one token file whose contrast is checked by a Vitest test. The native app menu and the reload popup are built from TypeScript with `@tauri-apps/api/menu`, which `core:default` already allows, so the capability file does not change. `RoutinePage.tsx` is split into small components under `src/pages/routine/`.

**Tech Stack:** Tauri 2.12.5 (`@tauri-apps/api` 2.12.4), React 19, TypeScript, TanStack Router, Vitest with `node:sqlite`, Biome, `lucide-react`.

**Spec:** `docs/superpowers/specs/2026-12-15-design-pass-design.md` (calls 1 to 23 are referenced as "call N"). Direction contract: `.impeccable/surfaces/src-pages-routinepage-tsx.md`. Sketch: `.impeccable/mocks/decision/model-pick.html` (local only).

## Global Constraints

- Capability file unchanged: `"webviews": ["ui"]`, no new permission. Menus use `@tauri-apps/api/menu` (`core:menu:default` is part of `core:default`, read in `src-tauri/gen/schemas/desktop-schema.json` on 2026-12-15).
- No React element over `.panel`. Anything that must sit over the game is a native menu.
- No code, style or focus change inside game pages.
- Every user-facing string in `src/strings.ts`, English, including menu labels, weekday and month names.
- No `opacity` on text. Colours come only from `src/tokens.css`.
- Fonts ship in `src/assets/fonts/` (woff2 plus licence), no CDN, no `@fontsource` dependency.
- Motion: paper and ink only, 150 to 300 ms (the tear may run up to 700 ms), ease-out, no bounce, no confetti, no sound. Every animation becomes a plain swap under `prefers-reduced-motion: reduce`.
- Sidebar default width 352 px (contract, first viewport); minimum 180 px and maximum half the window stay.
- Load the `design` skill before editing any `.tsx` or `.css` file.
- Pure logic in `src/routine/`, `src/storage/`, `src/theme/` and `src/app/*.ts` is written test-first.
- Gates: `pnpm test && pnpm lint && pnpm build` and `(cd src-tauri && cargo test && cargo clippy -- -D warnings)`.
- Visual checks run in `pnpm tauri dev` on macOS. It uses Ludo's real data: change no day state without saying so.
- Conventional commits, no tool attribution. Branch `feat/design-pass` (spec already committed in `513ef0f`).

## Review Focus

1. **The last game is answered just before midnight** and the day changes while the tear plays: the page must end on the new day's page, never on "Routine done" for a day that has not started. Test `the outcome of a new day with no rows is open` in Task 1, and the reload-day path is checked in Task 11 step 6.
2. **A Finished on the done page un-finishes the last finished game** (toggle back to to-do): today's page must come back, with no tear. Test `toggling a game back to to-do makes the outcome open` in Task 1.
3. **Undo after another write in Settings** (an Add, a reorder): the undo line must be gone, so a stale undo never restores into a changed order. Test `restore after an add puts the game back at its index` in Task 3 covers the data; Task 14 step 4 removes the line on any write.
4. **A shortcut pressed on the Settings page or on an empty list** (Cmd+Enter with no game): nothing happens, no error. Test `commands without a current game are ignored` in Task 7.
5. **dles.gg fails, then the player presses Retry while offline**: the card keeps its message and Retry stays usable, no spinner left on. Test `a failed load leaves failed true and busy false` in Task 12.

---

### Task 1: Day outcome, tomorrow and calendar parts

**Files:**
- Modify: `src/routine/routine.ts`, `src/routine/day.ts`, `src/strings.ts`
- Test: `src/routine/routine.test.ts`, `src/routine/day.test.ts`

**Interfaces:**
- Produces: `type DayOutcome = "open" | "done" | "closed"`; `dayOutcome(state: RoutineState): DayOutcome`; `stepIndex(current: number, delta: number, length: number): number`; `hostOf(url: string): string` (all in `routine.ts`). `nextDay(day: string): string`; `dayParts(day: string): { weekday: string; number: number; month: string; year: number }` (in `day.ts`). `strings.calendar.weekdays` (Sunday first) and `strings.calendar.months`.

- [x] **Step 1: Write the failing tests**

```ts
test("the outcome of an empty routine is open", () => {
  expect(dayOutcome({ order: [], current: 0, day: "2026-12-15", statuses: new Map() })).toBe("open");
});
test("the outcome is open while a game has no answer", ...);           // one finished, one without row
test("the outcome is done when every game is answered and one finished", ...);
test("the outcome is closed when every game is ignored", ...);
test("toggling a game back to to-do makes the outcome open", ...);     // routineReducer answer null on a done state
test("the outcome of a new day with no rows is open", ...);            // routineReducer "day" with empty statuses
test("stepIndex clamps to the list", () => {
  expect(stepIndex(3, 1, 8)).toBe(4);
  expect(stepIndex(7, 1, 8)).toBe(7);
  expect(stepIndex(0, -1, 8)).toBe(0);
  expect(stepIndex(0, 1, 0)).toBe(0);
});
test("hostOf keeps the host without www", () => {
  expect(hostOf("https://www.farflung.ca/play?x=1")).toBe("farflung.ca");
  expect(hostOf("https://scrandle.com/")).toBe("scrandle.com");
  expect(hostOf("not a url")).toBe("not a url");
});
test("nextDay crosses months, years and leap days", () => {
  expect(nextDay("2026-12-31")).toBe("2027-01-01");
  expect(nextDay("2028-02-28")).toBe("2028-02-29");
});
test("dayParts names the day in English", () => {
  expect(dayParts("2026-12-15")).toEqual({ weekday: "Tuesday", number: 15, month: "December", year: 2026 });
});
```

- [x] **Step 2: Run `pnpm test src/routine` and confirm the new tests fail** (functions not exported).

- [x] **Step 3: Implement the five functions and the two string arrays.** `dayParts` reads the names from `strings.calendar`, computed on `Date.UTC` so the machine's time zone cannot shift the weekday. `nextDay` mirrors `previousDay`.

- [x] **Step 4: Run `pnpm test src/routine`; expected PASS.**

- [x] **Step 5: Commit** `feat(routine): derive the day outcome and calendar parts`.

### Task 2: Ended streak

**Files:**
- Modify: `src/routine/streaks.ts`
- Test: `src/routine/streaks.test.ts`

**Interfaces:**
- Produces: `endedStreak(games: GameLifetime[], rows: DayRow[], today: string): number`: when yesterday did not count, the length of the most recent run of counting days before that gap; 0 when yesterday counts or no run exists. Days are judged with the existing `countsWith` rule. Today is never looked at.

- [x] **Step 1: Write the failing tests**, built like the existing `dayStreak` tests:
  - `endedStreak is 0 when yesterday counts`
  - `endedStreak measures the run before the gap`: D-5, D-4, D-3 count, D-2 and D-1 have no rows, result 3.
  - `endedStreak skips a gap of ignored days`: D-4 and D-3 count, D-2 and D-1 all ignored, result 2.
  - `endedStreak is 0 without rows`.
  - `endedStreak ignores today`: adding a finished row on today does not change the result.

- [x] **Step 2: Run `pnpm test src/routine/streaks`; the new tests fail.**

- [x] **Step 3: Implement.** Walk back from yesterday over non-counting days, stopping before the earliest day that has a row (so the loop ends on any input), then count consecutive counting days.

- [x] **Step 4: Run the tests; expected PASS.**

- [x] **Step 5: Commit** `feat(routine): measure the streak that ended before a gap`.

### Task 3: Restore a removed game

**Files:**
- Modify: `src/storage/gamesRepo.ts`
- Test: `src/storage/gamesRepo.test.ts`

**Interfaces:**
- Produces: `restoreGame(db: Db, id: number): Promise<void>`: clears `removed_day`, inserts the game among the active games at `min(old position, active count)`, renumbers with `saveOrder`. Relies on `removeGame` leaving the removed row's `position` untouched (it does: `saveOrder` only lists active rows).

- [x] **Step 1: Write the failing tests**
  - `restoreGame puts the game back at its index`: remove the 2nd of the 4 seeded games, restore it, `listGames` names are the seeded order and positions are `[0, 1, 2, 3]`.
  - `restore after an add puts the game back at its index`: remove the 2nd, add "Globle", restore: order is Wordle, Scrandle, Videogamedle, Farflung, Globle.
  - `restore appends when its old index is past the end`: remove the 4th, remove the 3rd, restore the 4th: it is last.
  - `restore keeps history and clears the removal`: a `finished` row survives and `listLifetimes` gives `removedDay` `null`.

- [x] **Step 2: Run `pnpm test src/storage/gamesRepo`; the new tests fail.**

- [x] **Step 3: Implement `restoreGame`** with `?` placeholders.

- [x] **Step 4: Run the tests; expected PASS.**

- [x] **Step 5: Commit** `feat(storage): restore a removed game at its place`.

### Task 4: Tokens, fonts and the contrast test

**Files:**
- Create: `src/tokens.css`, `src/fonts.css`, `src/assets/fonts/` (woff2 files and `OFL.txt`), `src/theme/contrast.ts`
- Modify: `src/main.tsx` (import `tokens.css` and `fonts.css` before `styles.css`), `src/styles.css`
- Test: `src/theme/contrast.test.ts`

**Interfaces:**
- Produces: CSS custom properties, set in `:root` and overridden in `@media (prefers-color-scheme: dark) { :root { … } }`: `--paper`, `--ink`, `--muted`, `--rule`, `--board`, `--board-deep`, `--board-ink`, `--red`, `--on-red`, `--error`, `--plate`, `--plate-ink`, `--plate-muted`, `--focus`. Font stacks `--font-text: "Barlow", system-ui, sans-serif` and `--font-display: "Barlow Condensed", "Barlow", system-ui, sans-serif`. Every later task uses only these names.
- Produces: `contrastRatio(a: string, b: string): number` (WCAG 2 relative luminance, `#rrggbb` in) and `readTokens(css: string): { light: Record<string, string>; dark: Record<string, string> }`.

- [x] **Step 1: Confirm the font licence.** Run `npm pack @fontsource/barlow @fontsource/barlow-condensed` in the scratchpad and read their `LICENSE`. If it is SIL OFL 1.1, copy the `latin` and `latin-ext` woff2 files of Barlow 400, 600, 700 and Barlow Condensed 600, 800, plus the licence as `src/assets/fonts/OFL.txt`. If it is not OFL, pick another OFL condensed grotesque, note it for the pull request, and continue with its names (call 18).

- [x] **Step 2: Write the failing contrast test.** `contrastRatio("#000000", "#ffffff")` is 21 within 0.01. Then, for both schemes read from `src/tokens.css` with `node:fs`, each pair passes:

```ts
const TEXT_PAIRS = [ // at least 4.5
  ["--ink", "--paper"], ["--muted", "--paper"], ["--red", "--paper"], ["--error", "--paper"],
  ["--plate-ink", "--plate"], ["--plate-muted", "--plate"], ["--board-ink", "--board"], ["--on-red", "--red"],
];
const UI_PAIRS = [["--focus", "--paper"], ["--rule", "--paper"]]; // at least 3
```

- [x] **Step 3: Run `pnpm test src/theme`; it fails** (no file).

- [x] **Step 4: Write `contrast.ts`, `tokens.css` and `fonts.css`.** Start from the sketch values (`--paper #fbfaf7`, `--ink #141414`, `--red #d42a1f`, `--board #6b7d8f`) and adjust until every pair passes; the sketch's white on `#6b7d8f` is expected to fail and needs a deeper board. Dark: charcoal newsprint, off-white ink, a deeper board, the same red (contract).

- [x] **Step 5: Rewrite colours in `styles.css`.** Replace all 18 `opacity` text dimmings with `--muted` or `--plate-muted`, both `#c0392b` with `--error`, `--accent` with `--red` or `--focus`, and add the missing `.update-offer .note` rule. Layout stays as is in this task. `grep -n "opacity" src/styles.css` must show only `button:disabled` and non-text uses.

- [x] **Step 6: Run the gates; expected all green.** Open `pnpm tauri dev`, check light and dark, the Barlow faces in use (Web Inspector, Fonts) and nothing loaded from the network.

- [x] **Step 7: Commit** `feat(theme): add colour tokens, bundled fonts and a contrast check`.

### Task 5: The board and the shell

**Files:**
- Create: `src/app/Board.tsx`
- Modify: `src/app/AppShell.tsx`, `src/app/sidebarWidth.ts`, `src/app/sidebarWidth.test.ts`, `src/pages/SettingsPage.tsx` (back link only), `src/strings.ts`, `src/styles.css`

**Interfaces:**
- Produces: `<Board>{children}</Board>`, the slate binding (app name, `dayParts(day).year`, a "Settings" link), the stub strip, then `children` as the hanging page. `AppShell` renders only `<Outlet />`. `DEFAULT_SIDEBAR_WIDTH = 352`.
- Produces: `strings.nav.settings` reused in the binding; `strings.settings.back = "Back to routine"`.

- [x] **Step 1: Update `sidebarWidth.test.ts` to expect the default 352; run it, it fails.**
- [x] **Step 2: Set `DEFAULT_SIDEBAR_WIDTH` to 352; the test passes.**
- [x] **Step 3: Remove the top bar** from `AppShell` and `styles.css`. Put the Board in the routine aside around the current list. Add the back link at the top of Settings.
- [x] **Step 4: Check in `pnpm tauri dev`:** binding, stubs, page; the game panel starts at the top of the window. Settings opens from the binding and comes back.
- [x] **Step 5: Run the gates and commit** `feat(shell): bind the sidebar to a calendar board`.

### Task 6: Today's page

**Files:**
- Create: `src/pages/routine/DayHead.tsx`, `src/pages/routine/GameList.tsx`, `src/pages/routine/DayFooter.tsx`
- Modify: `src/pages/RoutinePage.tsx`, `src/app/RoutineProvider.tsx`, `src/strings.ts`, `src/styles.css`

**Interfaces:**
- Consumes: `dayParts` (Task 1), `endedStreak` (Task 2).
- Produces: the context value gains `endedStreak: number`. `GameList` props: `{ order, statuses, current, trying, streaks, onSelect(index), onHover… }` (the bubble wiring moves as is). `DayFooter` props: `{ finished: number; total: number; dayStreak: number; endedStreak: number; offline: boolean }` (`offline` is wired in Task 13).
- Strings: `aside.counter = (f, t) => \`${f} of ${t} finished\``, `aside.gameStreakShort = (n) => \`${n} d\``, `aside.newStreak = (n) => \`New streak · the last one ran ${n} days\``. `aside.title` stays as a visually hidden heading.

- [x] **Step 1: Split `RoutinePage`** into the three components without visual change; run the gates.
- [x] **Step 2: Draw today's page** per the contract: red weekday in caps, day number about 150 px in `--font-display`, month, perforation, numbered list (red tick for finished, grey strike for ignored, black plate for current), game streak right-aligned in tabular figures and hidden at 0 (call 9), pick card below, footer. The sr-only status and streak texts stay.
- [x] **Step 3: Add the motions of call 22 for the list:** the tick draws itself, the strike draws across, and a single `.plate` element behind the rows slides to the current row (`transform: translateY`, 200 ms). All are disabled under reduced motion.
- [x] **Step 4: Show the broken-streak line** under the counters when `endedStreak >= 2` (call 8), in `--muted`.
- [x] **Step 5: Check in `pnpm tauri dev`** with Ludo's routine, light and dark, at 1200 px and on a large window. Do not answer a game.
- [x] **Step 6: Run the gates and commit** `feat(routine): draw today's calendar page`.

### Task 7: App menu and shortcuts (macOS)

**Files:**
- Create: `src/app/menuCommands.ts`, `src/app/appMenu.ts`, `src/app/useMenuCommands.ts`
- Modify: `src/main.tsx` or `src/router.tsx` (install the menu once), `src/pages/RoutinePage.tsx`, `src/strings.ts`
- Test: `src/app/menuCommands.test.ts`

**Interfaces:**
- Produces: `type MenuCommand = "finished" | "ignore" | "next" | "previous" | "reload" | "reload-unblocked" | "settings" | "routine"`; `ACCELERATORS: Record<MenuCommand, string>` with `"CmdOrCtrl+Enter"`, `"CmdOrCtrl+Shift+Enter"`, `"CmdOrCtrl+]"`, `"CmdOrCtrl+["`, `"CmdOrCtrl+R"`, `"CmdOrCtrl+Shift+R"`, `"CmdOrCtrl+,"`, `"CmdOrCtrl+1"` (call 1); `shortcutLabel(accelerator: string, mac: boolean): string` (`"⌘↩"`, `"⌘⇧R"`, `"Ctrl+Enter"`); `routeCommand(command: MenuCommand, ctx: { hasGame: boolean; onRoutine: boolean }): MenuCommand | null`.
- Produces: `installAppMenu(onCommand: (c: MenuCommand) => void): Promise<void>` builds, on macOS, the app submenu (about, hide, quit), Edit (predefined undo, redo, cut, copy, paste, select all), "Game" with the eight items, and Window (minimize, close), then `setAsAppMenu()`. On Windows it does nothing until Task 10.
- Produces: `useMenuCommands(handlers: Partial<Record<MenuCommand, () => void>>)`, a subscription the Routine page fills.
- Strings: `menu.game = "Game"`, `menu.next = "Next game"`, `menu.previous = "Previous game"`, `menu.routine = "Routine"`, `menu.settings = "Settings…"`, `routine.reloadUnblocked = "Reload without ad blocking"`.

- [x] **Step 1: Write the failing tests:** `shortcutLabel` for three accelerators on both platforms; `accelerators are unique`; `commands without a current game are ignored` (`routeCommand("finished", { hasGame: false, onRoutine: true })` is `null`, `"settings"` passes everywhere, `"next"` is `null` off the Routine page).
- [x] **Step 2: Run `pnpm test src/app/menuCommands`; it fails.**
- [x] **Step 3: Implement `menuCommands.ts`, then `appMenu.ts` and the hook.** Check `Menu`, `Submenu`, `MenuItem` and `PredefinedMenuItem` in `node_modules/@tauri-apps/api/menu/*.d.ts` before use. Next and previous dispatch `select` with `stepIndex` (Task 1). Finished and Ignore reuse `answer`, with the same double-press guard as the buttons.
- [x] **Step 4: Check in `pnpm tauri dev`** with a game page focused (click into it): each shortcut acts, and Cmd+C and Cmd+V still work in a game's text field. Use Next and Previous for the check; do not answer a game of the real routine without saying so.
- [x] **Step 5: Run the gates and commit** `feat(keyboard): drive the routine from the app menu`.

### Task 8: Panel header and reload popup

**Files:**
- Create: `src/pages/routine/PanelHeader.tsx`
- Modify: `src/pages/RoutinePage.tsx`, `src/app/appMenu.ts`, `src/strings.ts`, `src/styles.css`

**Interfaces:**
- Consumes: `hostOf`, `shortcutLabel`, `ACCELERATORS`.
- Produces: `popupReloadMenu(at: { x: number; y: number }, onCommand): Promise<void>` in `appMenu.ts`, a native menu with "Reload without ad blocking" opened with `Menu.popup(new LogicalPosition(x, y))` under the chevron.
- Strings: `routine.position = (n, t) => \`Game ${n} of ${t}\``, `routine.reloadOptions = "More reload options"`.

- [x] **Step 1: Build the 70 px header** (contract): "Game 4 of 8" in red condensed figures, the name in condensed caps, the host in `--muted`, then Reload with a chevron, Ignore, and Finished in red. Each action shows its text and a visible `<kbd>` with `shortcutLabel`, and carries `aria-keyshortcuts`. The trial header keeps its own actions in the same style.
- [x] **Step 2: Wire the chevron to `popupReloadMenu`.** If the popup cannot show over the game in `pnpm tauri dev`, fall back to a second labelled button and note it in the pull request (call 10).
- [x] **Step 3: Elsewhere, icon-only buttons** (chevron, pick card) show their label on `:hover` and `:focus-visible` in a CSS tooltip placed inside the sidebar or header, never below the header (call 5).
- [x] **Step 4: Check in `pnpm tauri dev`** (header, popup, tooltips by keyboard), run the gates, commit `feat(routine): label the panel header`.

### Task 9: List and resizer keys

**Files:**
- Modify: `src/app/sidebarWidth.ts`, `src/app/SidebarResizer.tsx`, `src/pages/routine/GameList.tsx`
- Test: `src/app/sidebarWidth.test.ts`

**Interfaces:**
- Produces: `resizeByKey(key: string, width: number, windowWidth: number): number | null`.

- [x] **Step 1: Write the failing tests:** at window 1200 and width 352, `ArrowLeft` gives 336, `ArrowRight` 368, `Home` 180, `End` 600, `Enter` 352, `"a"` gives `null`; `ArrowRight` at 600 stays 600.
- [x] **Step 2: Run them; they fail. Implement; they pass.**
- [x] **Step 3: Make the resizer focusable** (`tabIndex={0}`, `aria-valuemin`, `aria-valuemax`). On a handled key, call `onCommit(width)`.
- [x] **Step 4: In `GameList`, Up and Down move focus** between row buttons, clamped. Enter is the button's own click.
- [x] **Step 5: Check by keyboard in `pnpm tauri dev`,** run the gates, commit `feat(keyboard): size the sidebar and walk the list by keyboard`.

### Task 10: Windows keyboard spike, then the Windows path

**Files:** decided by the spike; at most `src/app/appMenu.ts`, or `src-tauri/Cargo.toml` with `src-tauri/src/lib.rs` and a new `src-tauri/src/shortcuts.rs`.

- [x] **Step 1: Prepare a throwaway spike commit** on `spike/windows-keys` from this branch. Under `cfg(windows)`, path A sets the same menu with `setAsWindowMenu()`. Path B registers the eight accelerators from Rust with `tauri-plugin-global-shortcut`: register on `WindowEvent::Focused(true)`, unregister on `false`, and emit the command to the `ui` webview with `emit_to(EventTarget::webview("ui"), "menu-command", id)`. An env var `DLES_KEYS=menu|shortcut` picks the path. Check the plugin's Rust API on docs.rs first.
- [x] **Step 2: Ludo runs both paths on his Windows machine** (`pnpm install`, `pnpm tauri dev`), with a game page focused. He reports three things: does each shortcut act, do Ctrl+R and F5 reach WebView2 instead, and does the menu bar look acceptable. This step waits for him.
- [x] **Step 3: Implement the chosen path on `feat/design-pass`** and delete the spike branch. Path B adds `tauri-plugin-global-shortcut` to `Cargo.toml` only, with no JS package and no capability change. Add `src-tauri` unit tests for the accelerator list if Rust holds one.
- [x] **Step 4: Run the gates; the `windows-check` workflow runs on the pull request. Commit** `feat(keyboard): bring the shortcuts to Windows`.

### Task 11: The tear, the done page and the closed page

**Files:**
- Create: `src/pages/routine/DonePage.tsx`, `src/pages/routine/useTear.ts`
- Modify: `src/pages/RoutinePage.tsx`, `src/strings.ts`, `src/styles.css`

**Interfaces:**
- Consumes: `dayOutcome`, `nextDay`, `dayParts`, `dayStreak`, `endedStreak`.
- Produces: `useTear(outcome: DayOutcome): { phase: "idle" | "tearing" | "broken-tearing"; showToday: boolean; setShowToday(v: boolean): void }`. The phase becomes `tearing` or `broken-tearing` only when the outcome moves from `open` to `done` or `closed` while the page is mounted. It returns to `idle` on `animationend`, at once under reduced motion. `showToday` resets to `false` on every such move.
- Strings: `done.title = "Routine done"`, `done.daysInARow = (n) => n === 1 ? "day in a row" : "days in a row"`, `done.tally = (f, i) => \`${f} finished · ${i} ignored\``, `done.seeToday = "See today's list"`, `closed.title = "Day closed"`, `closed.nothing = "Nothing finished today."`, `closed.streakEnds = (n) => \`The ${n}-day streak ends here.\``.

- [x] **Step 1: Render `DonePage`** when the outcome is `done` or `closed` and `showToday` is false (calls 6, 7, 20). The page shows tomorrow's weekday, number and month. Done: the title, then the streak as the largest element with `daysInARow`, then the tally. Closed: the title, `nothing`, and `streakEnds(dayStreak)` when `dayStreak >= 1` (today does not count, so `dayStreak` is the streak through yesterday), with a ragged top edge. Both show the pick card, the broken-streak line and "See today's list".
- [x] **Step 2: Clicking "See today's list" or a game sets `showToday`;** the panel keeps showing the current game throughout.
- [x] **Step 3: Draw the tears in CSS.** The clean tear lifts today's page off along the perforation with `clip-path` and `transform`. The broken tear snags, rips crooked and leaves a ragged stub on the board. Under reduced motion both are a plain swap, and the ragged edge stays as a still image.
- [x] **Step 4: Flip the streak numeral** on the done page, from the previous value to the new one, like a flip calendar (call 22).
- [x] **Step 5: Check the transitions without touching Ludo's data.** Temporarily render `DonePage` with fixed props, or use a scratch database (Task 16 step 2 describes the move-aside). Cover: done and closed, `showToday` and back, reduced motion (System Settings › Accessibility › Display › Reduce motion), reopening on a done day (no tear).
- [x] **Step 6: Check that a day change during the tear lands on the new day's page:** `reloadDay` dispatches `day`, the outcome becomes `open`, and the hook drops the phase.
- [x] **Step 7: Run the gates and commit** `feat(routine): tear the day off when the routine ends`.

### Task 12: Empty list and a pick that can fail

**Files:**
- Modify: `src/dles/useDailyPick.ts`, `src/dles/PickCard.tsx`, `src/pages/RoutinePage.tsx`, `src/pages/routine/GameList.tsx`, `src/strings.ts`, `src/styles.css`
- Test: `src/dles/dailyPick.test.ts`, `src/dles/useDailyPickState.test.ts` (new, see step 3)

**Interfaces:**
- Produces: `useDailyPick()` also returns `failed: boolean` and `retry(): void`; the `hasRoutine` gate goes away.
- Strings: `routine.empty = "No games yet"`, `routine.addGame = "Add a game"`, `routine.importList = "Import a list…"`, `routine.welcome = "Try the pick of the day, or add your own games in Settings."`, `pick.unavailable = "dles.gg didn't answer"`, `pick.retry = "Retry"`. Remove `routine.emptyLink`.

- [x] **Step 1: Write the failing test** `load draws a pick for an empty routine` in `dailyPick.test.ts` (`load(day, [])` returns a pick from the fixture catalog). Run it; if it already passes, keep it as a guard.
- [x] **Step 2: Remove the gate** in `useDailyPick` (spec call 15 supersedes its comment).
- [x] **Step 3: Extract the load state** into a pure reducer `pickLoadReducer` in `src/dles/pickLoad.ts` with states `{ busy, failed }` and events `start | loaded | error`. Write `a failed load leaves failed true and busy false` and `retry after a failure clears failed while loading` first. Then use it in the hook; `retry` reruns the load effect.
- [x] **Step 4: The card shows the unavailable line and Retry** when `failed` (call 13). On "Another one" it turns like a page (call 22).
- [x] **Step 5: Remove the early return** in `RoutinePage`. With no games, today's page shows "No games yet" with two links to Settings, plus the pick. The panel shows the welcome on paper, or the trial. `hideGames()` runs when no game is shown.
- [x] **Step 6: Check in `pnpm tauri dev`:** a failed pick (turn Wi-Fi off before launch), then Retry. The empty list is checked by Ludo in Task 16, with the database moved aside.
- [x] **Step 7: Run the gates and commit** `feat(pick): keep the pick on an empty list and say when dles.gg fails`.

### Task 13: Load retry and the offline line

**Files:**
- Create: `src/startup/useOnline.ts`
- Modify: `src/app/RoutineProvider.tsx`, `src/pages/routine/DayFooter.tsx`, `src/strings.ts`

**Interfaces:**
- Produces: `useOnline(): boolean`. It starts at `navigator.onLine`, goes false on `offline`, and on `online` re-checks with `isOnline(fetchProbe)` before going true.
- Strings: `loadRetry = "Retry"`, `aside.offline = "Offline. Games may not load."`.

- [x] **Step 1: Make the provider's load rerunnable** with an `attempt` counter. The error screen shows `strings.loadError` with a Retry button that increments it (call 12).
- [x] **Step 2: Write `useOnline`** and pass its value to `DayFooter`, which shows the offline line in `--error` (call 14).
- [x] **Step 3: Check in `pnpm tauri dev`:** Wi-Fi off, then on, during a session. Run the gates and commit `feat(routine): retry a failed load and show when the network drops`.

### Task 14: Settings in the world, edit row and undo

**Files:**
- Modify: `src/pages/SettingsPage.tsx`, `src/strings.ts`, `src/styles.css`

**Interfaces:**
- Consumes: `restoreGame` (Task 3), `Board` (Task 5).
- Strings: `settings.removed = (name) => \`${name} removed\``, `settings.undo = "Undo"`.

- [x] **Step 1: Restyle Settings on the board,** with one sheet of newsprint. The layout is the builder's choice within the contract.
- [x] **Step 2: Rework the edit row (call 23).** The name and URL inputs take the cells of the name and URL texts. Save and Cancel take the actions' place. The drag handle shows disabled. In the read row, Edit comes before Remove, and Remove sits last and quieter.
- [x] **Step 3: Remove shows the undo line** at the bottom of the page for 10 s (call 11). Undo calls `restoreGame` then `refresh()`, and moves focus back to the restored row's Edit button.
- [x] **Step 4: Any other write ends the undo window.** Clear the line in the shared `write()` helper before it runs.
- [x] **Step 5: Check in `pnpm tauri dev`.** Undo needs a removal: add a throwaway game first, remove it, undo it, then remove it for good. Run the gates and commit `feat(settings): bring Settings into the calendar and undo a removal`.

### Task 15: Startup, update offer, dialogs and icon

**Files:**
- Create: `src-tauri/icons/source/icon.svg`
- Modify: `src/startup/StartupGate.tsx`, `src/update/UpdateOffer.tsx`, `src/update/UpdateSection.tsx`, `src/sharing/ExportDialog.tsx`, `src/sharing/ImportDialog.tsx`, `src/styles.css`, `src-tauri/icons/*` (generated)

- [x] **Step 1: Restyle the splash, offline page, install error, update offer, Settings › Updates and the two dialogs** in the world. Text buttons keep their text, errors use `--error`, and the `.note` paragraph reads in `--muted`.
- [x] **Step 2: Draw the icon:** a tear-off calendar page on the slate board, red weekday band, a heavy numeral. It must read at 32 px. Commit the SVG as the source.
- [x] **Step 3: Run `pnpm tauri icon src-tauri/icons/source/icon.svg`** and keep the desktop set, so no default Tauri raster remains (call 19). Drop the `src-tauri/icons/ios/` and `src-tauri/icons/android/` folders: the bundle lists only desktop icons (Ludo, 2026-12-16).
- [x] **Step 4: Check the splash and offline page** (Wi-Fi off at launch) and the dialogs in `pnpm tauri dev`. Check the icon with `pnpm tauri build --debug`, opened from `src-tauri/target/debug/bundle/macos/`.
- [x] **Step 5: Run the gates and commit** `feat(design): restyle startup, updates, dialogs and the app icon`.

### Task 16: Finish review, DESIGN.md and the manual check

**Files:**
- Create: `DESIGN.md`, `.impeccable/design.json`
- Modify: this plan (ticks), `docs/superpowers/specs/2026-11-03-mvp-design.md` only if a backlog line changes

- [x] **Step 1: Run the finish review** (`impeccable-finish-reviewer`) on the branch. Fix what it blocks on, record its verdict for the pull request, then run `impeccable document` in scan mode to write `DESIGN.md` and `.impeccable/design.json` with the real tokens (call 21).
- [x] **Step 2: Ludo runs the macOS checklist,** each item ticked here by him:
  - [x] First viewport matches the contract, light and dark.
  - [x] Every shortcut works with a game page focused; copy and paste work in a game.
  - [x] List keys and resizer keys; the width is kept after a relaunch.
  - [x] Header: "Game N of M", host only, Reload popup, `kbd` hints.
  - [x] The last answer tears the page; the done page shows the streak as the hero; "See today's list" works.
  - [x] A day with every game ignored gets the broken tear and "Day closed" (on a scratch database).
  - [x] Reduce motion: every motion is a plain swap.
  - [x] Empty list: quit the app, move `desktop-dles.db` with its `-wal` and `-shm` files out of `~/Library/Application Support/io.github.ludovicnoirault.desktopdles/` (verified location, 2026-12-15), launch, check today's page and the pick, quit, put the three files back.
  - [x] Remove then Undo in Settings; the edit row keeps its layout.
  - [x] Pick failure and Retry; offline line; load error Retry (database file made unreadable on the scratch copy).
  - [x] Splash, offline page, update offer, dialogs and the Dock icon in the new world.
  - [x] Settings › Appearance: Light and Dark each override the system, System follows it again, the choice survives a relaunch, and a game page that has a dark mode follows.
  - [x] Focus, light and dark: Tab shows an ink (dark: off-white) ring on a list row and on a header button; selected text and the sidebar and Settings scrollbars use the world's colours (finish review fix 6).
  - [x] Undo: finish a game, remove it in Settings, Undo; it comes back finished. During a pick trial, Cmd+Enter does nothing and Cmd+R reloads the trial.
  - [x] Windows (`windows-check` build): the menu bar shows Edit, Game, Window; every shortcut acts with a game focused; the game page and the Reload popup sit right under the header, not shifted by the menu bar.
- [ ] **Step 3: Run the gates once more, commit** `docs: record the design pass check and design system`, then `/reviewee` and `open-pr`.

### Task 17: Theme choice (call 24)

Added on 2026-12-15 at Ludo's request. Runs before Task 16 step 1, so `DESIGN.md` records it.

**Files:**
- Create: `src-tauri/src/theme.rs`, `src/app/theme.ts`, `src/pages/settings/ThemeChoice.tsx`
- Modify: `src-tauri/src/lib.rs`, `src/storage/gamesRepo.ts`, `src/app/RoutineProvider.tsx` (where `getSidebarWidth` runs at launch), `src/pages/SettingsPage.tsx`, `src/strings.ts`, `src/styles.css`
- Test: `src/storage/gamesRepo.test.ts`, the Rust unit test in `theme.rs`

**Interfaces:**
- Produces: `type ThemeChoice = "system" | "light" | "dark"`; `getThemeChoice(db): Promise<ThemeChoice>` and `setThemeChoice(db, choice): Promise<void>` in `gamesRepo.ts`, next to `getSidebarWidth`, key `theme` in `settings`, missing or unknown value reads as `"system"`; `applyTheme(choice): Promise<void>` in `src/app/theme.ts`, invoking the Rust command `set_theme` with `null` for `"system"`.
- Rust: `#[tauri::command] fn set_theme(window: tauri::Window, theme: Option<String>) -> Result<(), String>` calling `Window::set_theme(Option<Theme>)` (tauri 2.12.5, `src/window/mod.rs:1996`); a pure `parse_theme(Option<&str>) -> Result<Option<Theme>, String>` that accepts `"light"`, `"dark"` and none, and rejects anything else.
- Strings: `settings.appearance = "Appearance"`, `settings.themeSystem = "System"`, `settings.themeLight = "Light"`, `settings.themeDark = "Dark"`.

- [x] **Step 1: Write the failing tests:** `getThemeChoice` returns `"system"` on an empty table and on an unknown value, and `setThemeChoice` then `getThemeChoice` round-trips each choice; `parse_theme` maps the three inputs and rejects `"blue"`.
- [x] **Step 2: Implement** the repo functions, the Rust command (registered in `generate_handler!`, listed in the `build.rs` app manifest, granted by `allow-set-theme` in `capabilities/ui.json`) and `applyTheme`. Apply the stored choice at launch, next to the sidebar width.
- [x] **Step 3: Add the control** to Settings: a radio group of three, styled as one segmented control on the newsprint sheet, keyboard operable (arrows move between options), saved and applied on change.
- [x] **Step 4: Check on screen** that the `ui` page follows the window theme through `prefers-color-scheme`. If it does not, add `:root[data-theme]` overrides in `tokens.css` driven by the same choice, and say so in the report.
- [x] **Step 5: Run the gates and commit** `feat(settings): choose the theme, or follow the system`.
