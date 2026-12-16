# Design pass design

Date: 2026-12-15. Status: approved by Ludo on 2026-12-15.

## Intent

v0.7.0 works, but it looks like any utility: system font, one accent blue, no trace of a daily ritual, and
the best moment of the day (routine done, streak kept) is the quietest text on screen. A critique of the UI
scored it 23/40 on Nielsen's heuristics and listed six findings
(`~/.claude/cache/rendus/desktop-dles/passe-design/critique.html`, source-only review, nothing rendered).

This pass gives the app a visual world of its own, a page-a-day tear-off calendar, and fixes the six
findings on the way: a real end moment, the keyboard, contrast, the empty list, ambiguous labels, and
safety nets. It covers every surface of the app in one branch. Merging it releases v0.8.0.

Who it is for and why is in `PRODUCT.md` (repo root, written 2026-12-15). The direction contract is
`.impeccable/surfaces/src-pages-routinepage-tsx.md`, and the chosen sketch is
`.impeccable/mocks/decision/model-pick.html` (local only: Impeccable keeps its mocks out of git). Both are
inputs to this spec, not repeated here.

## Decided by Ludo

- Scope: all six findings of the critique (2026-12-15):
  1. Routine-done screen, streak as the hero.
  2. Keyboard shortcuts in the routine, sidebar resizer usable by keyboard.
  3. Muted-colour and error tokens instead of the 18 `opacity` values, contrast measured.
  4. Empty list keeps the pick of the day.
  5. Labels and icons: streak shown at 0, raw URL in the header, Reload vs "Reload without blocking",
     unlabeled "3/7".
  6. Confirm or undo on Remove, retry on load error, a signal when dles.gg or the network is down.
- Tone: a warm ritual, an identity of its own (colour, type), a real end moment. It must not read as a cold
  pro tool or as loud gamification (2026-12-15).
- The whole app in one pass: Routine, routine-done, Settings, splash, offline page, update offer, import and
  export dialogs, app icon (2026-12-15).
- Appearance follows the system: one world, rendered light and dark (2026-12-15).
- Direction: the page-a-day tear-off calendar, over the café stamp card and "The usual" (2026-12-15). The
  contract and sketch above fix its thesis, palette roles, first viewport and motion grammar.
- Keyboard: option C of the brainstorming (2026-12-15). Routine actions go through the native app menu
  with Cmd (macOS) or Ctrl (Windows) accelerators, so they work while the game holds focus; plain keys
  move in the list and size the sidebar while the app's own UI holds focus.
- End of the routine lives in the sidebar (2026-12-15): when the last game is answered, today's page
  tears off along the perforation and tomorrow's page shows beneath, with the routine streak as the hero.
  The game panel keeps the last game, so its own share button stays at hand.
- A broken streak gets one quiet line on the day the player comes back (option B, 2026-12-15). No record
  ("best") is shown.
- A day answered with no game finished (every game ignored) closes too, but with a tear that is not
  satisfying, to mark that the day breaks the streak (2026-12-15). See call 20.
- The Windows keyboard spike runs on Ludo's Windows machine during this pass (2026-12-15).
- Build approach: one branch `feat/design-pass`, one pull request, tasks ordered so every commit leaves the
  app usable (approach 1, 2026-12-15).

## Proposed by Claude, confirmed

Each line is a call made while writing this spec. The source says what it rests on. Ludo reviewed the list
and handed the remaining calls to Claude (2026-12-15); he put two former non-goals back in scope, which
became calls 22 and 23.

1. Shortcuts (from option C): Cmd/Ctrl+Enter Finished, Cmd/Ctrl+Shift+Enter Ignore, Cmd/Ctrl+] next game,
   Cmd/Ctrl+[ previous game, Cmd/Ctrl+R Reload, Cmd/Ctrl+Shift+R Reload without ad blocking,
   Cmd/Ctrl+, Settings, Cmd/Ctrl+1 Routine. "Next" and "previous" move by one row, whatever its state.
2. The macOS app menu keeps the standard Edit menu (copy and paste must still work inside games) and Window
   menu. New items sit in a "Game" menu. Source: replacing the default menu drops those items otherwise
   (inferred, check in the build).
3. Windows: a native menu bar would clash with the paper world. The plan starts the keyboard work with a
   short spike that Ludo runs on his Windows machine: menu bar, or accelerators registered only while the
   window is focused (`tauri-plugin-global-shortcut`, registered on focus, unregistered on blur). The plan
   writes the Windows path from the spike's result. The plugin, if chosen, is called from Rust only, so the
   capability file does not change. The spike also tells whether WebView2 keeps its own browser keys
   (Ctrl+R, F5) while a game holds focus (not verified).
4. Plain keys while the app UI holds focus: Up and Down move the focus in the game list, Enter opens the
   focused game. The resizer takes focus (`tabIndex=0`): Left and Right change the width by 16 px, Home and
   End go to the bounds, Enter restores the default width, which is saved like a drag.
5. Each shortcut shows in the tooltip of its button and in the menu. Tooltips show on focus as well as on
   hover, not only through `title`.
6. Reopening the app on a day whose routine is already done shows tomorrow's page directly. The tear only
   plays at the moment the last game is answered. Under `prefers-reduced-motion` it is a plain swap.
7. The done page shows: tomorrow's weekday, number and month; "Routine done"; the routine streak at hero
   size with "days in a row"; "N finished · M ignored"; the pick of the day as usual; a "See today's list"
   button. A click on that button or on any game (from the list it reveals) shows today's page again.
   Showing today's page is a view flag of the Routine page, not a change of day state. While the done page
   shows, Cmd/Ctrl+] and [ still move the panel from game to game, and Finished or Ignore still toggle the
   current game's answer. A toggle that leaves a game unanswered ends "done", so today's page comes back
   without the tear.
8. The broken-streak line reads "New streak · the last one ran N days". It shows on any day whose previous
   day did not count (`dayCounts` false for yesterday) when the streak that ended before that gap ran at
   least 2 days. It is measured from days before today only, so it does not change while today is played.
   The next day, yesterday counts again and the line is gone. It sits under the footer counters, on today's
   page and on the done page, in the muted ink, never in red. The length comes from a new pure function in `src/routine/streaks.ts`, written
   test-first.
9. The day number of a game streak hides at 0. Above 0 it reads "12 d" in tabular figures, with the full
   "12-day streak" for screen readers, as today.
10. Panel header: "Game 4 of 8", the game name, the host only (`farflung.ca`, not the URL), then Reload,
    Ignore and Finished, each with a visible text label. "Reload without blocking" is renamed
    "Reload without ad blocking" and moves into a native popup menu opened from a small chevron next to
    Reload (a native menu draws above the game webview; an HTML dropdown would sit under it). It also stays
    in the app menu. If a native popup cannot be opened over the game from the `ui` webview (checked on
    docs.rs, then in the build), the fallback is a second labelled button in the header.
11. Remove in Settings gets an undo, not a confirmation: the row disappears, and a line "Wordle removed ·
    Undo" shows at the bottom of the Settings page until the next change or for 10 seconds. Any other write
    in Settings (add, edit, remove, reorder, import) ends the undo window. Undo clears `removed_day` and puts
    the game back at its old index: `removeGame` leaves the removed row's `position` untouched (only the
    active rows are renumbered), so that value is the index it had. The restore inserts it there among the
    active games and renumbers them. Source: `removeGame` is already a soft delete
    that keeps history (`src/storage/gamesRepo.ts:53`, `gamesRepo.test.ts:49`). The restore function is
    written test-first in `gamesRepo.ts`.
12. The "Could not load your games" screen gets a Retry button that runs the load again
    (`src/app/RoutineProvider.tsx:129`).
13. Pick of the day when dles.gg does not answer: the card shows "dles.gg didn't answer" with a Retry
    button, instead of disappearing silently. This reverses a rule of
    `2026-11-06-daily-pick-design.md` ("If loading fails, it stays hidden, with no error message"); that
    spec gets a pointer here.
14. Network lost during a session: the app listens to the `ui` webview's `offline` and `online` events and
    re-checks with `isOnline` (`src/startup/network.ts`). While offline, the sidebar footer shows "Offline.
    Games may not load." Nothing covers the game panel.
15. Empty list: the Routine page keeps today's page and the pick of the day. The list area says "No games
    yet" with "Add a game" and "Import a list…", both going to Settings. The panel shows a short welcome on
    paper, or the pick when tried. This reverses the daily-pick rule "The pick is for people who already
    have a routine" (`src/dles/useDailyPick.ts:41`); that spec gets a pointer here. Since 2026-12-16 a fresh
    install shows the starter pad in place of the welcome (`2026-12-16-starter-picks-design.md`).
16. The top bar (`AppShell.tsx`) goes away: the board binding at the top of the sidebar carries the app
    name and a "Settings" link; Settings carries a way back to the routine. The game panel gains the
    top bar's height.
17. Tokens: one `styles.css`, rewritten with custom properties for paper, ink, muted ink, board, red and
    error, light and dark through `prefers-color-scheme`. No `opacity` on text. A Vitest test reads the
    token values for both schemes and checks each text pair against WCAG AA (4.5:1 for body text, 3:1
    for large numerals and UI borders).
18. Fonts: Barlow and Barlow Condensed, as in the sketch, if their licence is confirmed as SIL OFL 1.1 (not
    verified). Only the weights used ship, as woff2 files under `src/assets/fonts/` with the licence text,
    loaded through `@font-face`. No `@fontsource` dependency, no CDN. If the licence is not OFL, the build
    substitutes another OFL condensed grotesque and says so in the pull request.
19. App icon: a tear-off calendar page drawn as SVG, committed as the source, rasterized with
    `pnpm tauri icon`. The full set it generates replaces the current files under `src-tauri/icons/`, so no
    default Tauri raster stays behind. Each shipped raster traces back to that SVG.
20. The broken tear, for a day with no game finished (from Ludo's answer): the page snags at the
    perforation, rips crooked and leaves a ragged stub on the board, still paper only, short and unbounced.
    The page beneath reads "Day closed" instead of "Routine done", the streak is not the hero, and one calm
    line says "Nothing finished today." followed, when a streak of 1 day or more ran until yesterday, by
    "The N-day streak ends here." Under reduced motion it is a plain swap, and the ragged edge stays
    visible as a still image. Reopening the app that day shows that closed page directly.
21. The finish review (`impeccable-finish-reviewer`) and `impeccable document` (token-bearing `DESIGN.md`
    and `.impeccable/design.json`) are the last tasks of the plan, before the pull request. Source:
    the contract's FINISH line.
22. Motion beyond the tear (back in scope by Ludo, details Claude's call): small, paper-and-ink moves only,
    150 to 300 ms, ease-out, never a bounce. The red tick draws itself when a game is finished; the grey
    strike draws across an ignored game; the black plate of the current game slides to the next row; the
    streak numeral on the done page turns over like a flip calendar from yesterday's value to today's; the
    pick card turns like a page on "Another one". Nothing moves in the game panel (a native webview). No
    confetti, sound, badge or level: the tone rules out loud gamification (Ludo, 2026-12-15). Under
    `prefers-reduced-motion` every one of them is a plain swap.
23. Settings edit row (back in scope by Ludo, details Claude's call): editing a game keeps the row's layout.
    The name and URL fields take the place of the name and URL texts in the same grid cells, Save and
    Cancel take the place of the row's actions, and the drag handle stays visible but disabled. In the
    read row, Edit comes before Remove, and Remove sits last, quieter, at the far right.
24. Theme choice (asked by Ludo, 2026-12-15, details Claude's call): Settings has an "Appearance" control
    with three positions, System, Light and Dark. System is the default and follows the device, as before.
    The choice is stored in the `settings` table under the key `theme` and applied at launch. It is applied
    to the main window through a Rust command that calls `Window::set_theme`, so the title bar, the native
    menus and the `ui` page follow it. The JS `setTheme` is not used: its permission
    (`core:window:allow-set-theme`) is not in `core:default` and would grant every window operation of that
    plugin permission. Instead `set_theme` joins the app manifest in `build.rs` and the `ui` capability
    gains `allow-set-theme` alone; `"webviews": ["ui"]` stays as it is.
    Game pages that honour `prefers-color-scheme` are expected to follow the window (inferred, to check on
    screen). The app never forces a theme inside a game page.

## Goals

1. The Routine page renders the first viewport of the contract: board binding, stubs, today's page with
   weekday, day number and month, perforation, numbered game list, pick of the day, footer with
   "N of M finished" and the streak; the 70 px panel header; the game webview below, uncovered.
2. Answering the last game tears today's page off and shows the done page (call 7), with the streak as the
   largest element of the sidebar. A day with no game finished gets the broken tear and the closed page
   (call 20).
3. Every routine action works from the keyboard while the game holds focus on macOS (calls 1 and 2); the
   list and the resizer work from the keyboard while the app UI holds focus (call 4).
4. No text colour relies on `opacity`; every text pair passes the contrast test in light and dark.
5. An empty list still shows today's page and the pick (call 15).
6. Labels: position labelled, host only, both reloads named, no "0" streak (calls 9 and 10).
7. Remove can be undone; a failed load and a failed pick can be retried; a lost network shows
   (calls 11 to 14).
8. Settings, splash, offline page, update offer, import and export dialogs and the app icon live in the
   same world.
9. `DESIGN.md` and `.impeccable/design.json` record the real tokens after the build.
10. The small motions of call 22 play, and the Settings edit row keeps its layout (call 23).
11. Settings › Appearance switches between System, Light and Dark, and the choice survives a relaunch
    (call 24).

## Non-goals

Inferred while writing; each says where it comes from. Ludo confirms or strikes each one.

- No record or "best streak" anywhere (Ludo chose B over C, 2026-12-15).
- No confetti, sound, badge or level (contract, motion grammar; "not loud gamification"). Motion itself is
  in scope, see call 22.
- No in-app explanation of the streak rules or of Ignore's effect on them (critique heuristic 10, not among
  the six findings).
- ~~No theme switch in Settings.~~ Struck by Ludo on 2026-12-15: a three-position theme choice is in scope,
  see call 24.
- No database migration. The undo and the broken-streak line reuse existing columns (inferred from
  `gamesRepo.ts` and `streaks.ts`).
- No translation, notification, sync, history or share text (backlog of `2026-11-03-mvp-design.md`).
- Game pages untouched: no script, style or focus trick inside them (`AGENTS.md`, security invariants).
- Beyond the keyboard spike, Windows is not a merge blocker: the full Windows check stays a separate step,
  as for v0.7 (palace "Next up").

## Constraints

- Security invariants of `AGENTS.md` hold. The capability file stays `"webviews": ["ui"]`. Menu events
  reach the UI through a Tauri event to the `ui` webview, never through a game webview.
- No React element may overlap the `.panel` area: the game is a native child webview drawn on top. Menus
  and popups that must sit over the panel are native (call 10).
- Fonts and every other asset ship inside the app: offline startup, no CDN.
- Every user-facing string lives in `src/strings.ts`, in English.
- Load the `design` skill before any `.tsx` or `.css` edit.
- Pure logic stays test-first (`src/routine/`, `src/storage/`): the previous-streak function, the restore
  function, the contrast test.
- Visual checks: Tauri on macOS exposes no CDP, so screenshots come from the running app (`pnpm tauri dev`).
  The dev build uses the installed app's data (inferred: one `identifier` in `tauri.conf.json`), so it
  shows Ludo's real routine: no day state changes during a check without saying so.
- Tauri APIs (menu, popup, global shortcut) are checked on docs.rs for the installed version, not from
  memory.

## Approaches

| Approach | Order | For | Against |
|---|---|---|---|
| 1. One branch, one PR (chosen) | Tokens and fonts, shell and routine, end and tear, keyboard, Settings and safety nets, startup and dialogs, icon, finish review and `DESIGN.md` | One coherent world, one release | A large PR to review (about 15 files) |
| 2. Two stacked PRs | Behaviour in the current look first, then the world | Fixes ship sooner, smaller reviews | Same JSX and CSS touched twice, labels written twice |
| 3. World first, behaviour after | The reverse of 2 | The new look shows at once | The keyboard and the end screen belong to the world; splitting them cuts the signature in two |

Ludo picked 1: the handoff already planned one `feat/design-pass` branch, and the signature (tear, end page)
needs both halves.

## Left to the builder

- Exact sizes, spacing and the dark rendition, within the contract (board deeper, charcoal newsprint,
  off-white ink, same red).
- How the tear is drawn (CSS `clip-path` and `transform` on the page element, no animation library).
- The layout of Settings, splash, offline page, update offer and dialogs in the world.
- The icon drawing.
- Where the undo line and the offline line sit, within the rules above.

## Verification

- `pnpm test`, `pnpm lint`, `pnpm build`, `(cd src-tauri && cargo test && cargo clippy -- -D warnings)`.
- New tests: previous-streak length, game restore, contrast of token pairs.
- A manual checklist on macOS in the plan's last task, run by Ludo: first viewport, tear and done page,
  broken tear and closed page, small motions, Settings edit row, reduced motion, every shortcut with the game focused, list and resizer keys, empty list, undo, retries,
  offline line, dark mode, icon in the Dock. The empty-list check runs with the app quit and its database
  file moved aside, then put back; Ludo's routine is never emptied.
- The finish review verdict and `DESIGN.md` exist before the pull request.
