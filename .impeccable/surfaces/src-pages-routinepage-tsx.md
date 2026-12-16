---
version: 1
slug: "src-pages-routinepage-tsx"
primary_target: "src/pages/RoutinePage.tsx"
related_targets: ["src/pages/SettingsPage.tsx","src/styles.css","src/app/AppShell.tsx"]
---

# Surface brief: Desktop Dles, whole app (replacement world)

- Scope: every surface of the app in one pass: Routine page (list, panel header, pick of the day, empty list), routine-done screen, Settings, startup splash, offline page, update offer, import and export dialogs, app icon.
- Mode: operate.
- Audience and job: see PRODUCT.md (small public of dles players; play the day's games in order, keep the streaks).
- Replaces: the v0.7.0 look, kept in git as evidence and anti-reference.
- Must sound wrong if it reads as a cold pro tool or as loud gamification (Ludo, 2026-12-15).
- Appearance: follows the system, one world rendered light and dark (Ludo, 2026-12-15).
- Findings to carry (critique 2026-12-15): routine-done screen with the streak as hero; keyboard shortcuts and a keyboard-usable resizer; muted and error tokens instead of opacity, contrast measured; empty list keeps the pick; labelled position, host instead of raw URL, clear Reload labels, streak shown at 0; confirm or undo on Remove, retry on load error, offline and dles.gg-down signals.
- Constraints: no React element over the game panel; fonts ship in the app with a checked licence; strings in `src/strings.ts`; no code in game pages, so shortcuts work only while focus is in the app UI.
- Chosen sketch: `.impeccable/mocks/decision/model-pick.html`.
- Open decisions: the exact faces (sketch used Barlow and Barlow Condensed), the dark rendition, the icon drawing, the end-screen layout below the first viewport.

## Direction contract

THESIS: Each routine day is one page of a tear-off calendar. Today's date owns the top of the sidebar, the games are the day's entries, and answering the last game tears the page off onto tomorrow. It refuses the category default: a neutral source-list sidebar, system type, one accent blue and check icons.

OWN-WORLD: A slate cardboard board binds the window's left edge, with the stubs of torn pages along its top. Below it hangs the newsprint page (near-white, never cream) in black ink. Calendar red is kept for the weekday, the day's ticks and the one primary action. Heavy condensed numerals carry the date, counts and streaks. The list uses one text size; the current game is a reversed black plate, an ignored game a grey strike. Dark: charcoal newsprint, off-white ink, a deeper board, the same red.

STORY: The player opens the app and reads today's date and what is left. Each game gets Finished or Ignore, and the next game still to do opens. When the last game is answered, the page tears away and the end screen makes the routine streak the hero, with tomorrow's number waiting. An empty list still shows today's page and the pick of the day.

FIRST VIEWPORT: Left, the resizable sidebar (default 352 px): the board binding with the app name and year, the stub strip, then the page: red weekday in caps, the day number at about 150 px, the month, a perforation, the numbered game list (red tick, grey strike, black plate, streak right-aligned in tabular figures), the pick of the day, and a footer with "N of M finished" and the streak. Right, a 70 px newsprint header: "Game 4 of 8", the game name in condensed caps, the host only, a labelled Reload, Ignore, and Finished in red. The game webview fills the rest; nothing of the app overlaps it. Signature interaction: the tear along the perforation at routine end. Motion grammar: paper moves only (tear, page turn), short and unbounced, a plain swap under reduced motion; no confetti.

FORM: page-a-day tear-off calendar; position 1 of the ordered grounded list, shown as Impeccable's pick and chosen by Ludo over the rolled candidate (position 3, the café stamp card); seed:d99719997d311413.

FINISH: "unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance"
