# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

A Tauri 2 desktop app for macOS (first) and Windows. The UI runs in a system WebView (WKWebView on macOS,
WebView2 on Windows), so it is designed as web.

## Users

Players of "dles", the daily web games such as Wordle, Scrandle, Videogamedle or Farflung, who keep a
routine of several of them every day. Ludo built it and is the first user; the app is designed for a small
public: any dles player who finds the release on GitHub, including the friends Ludo shares game lists with
on Discord. A new user arrives with no games and must get to a working routine without help.

The job: play today's dles one after another, know which ones are done, and keep going day after day.

## Product Purpose

Without the app, the routine means a folder of browser tabs and a memory of which games are done. Desktop
Dles puts the routine in one window: the games on the left, the current game playing on the right, and
"Finished" and "Ignore" to record each game and move to the next one still to do.

It keeps a state per game for the day (to do, finished, ignored) and derives two streaks: one per game and
one for the routine as a whole. The streaks are the long-term value: they tell the player whether they keep
up. A pick of the day from dles.gg helps the player discover new games, try one in place, and add it.

Success: the player opens the app, plays the routine to its end without opening a browser, and comes back
the next day.

## Positioning

The routine itself, across any site. dles.gg lists games and a browser opens them; neither keeps a
multi-site routine, the day's state, or streaks that span games. Desktop Dles does, and pairs it with
discovery: the pick of the day is part of the core, not a bonus.

## Operating Context

- Played in the morning or late in the evening (often around 23:00 or midnight), in one sitting of several
  games.
- Screen varies: a laptop screen, sometimes a large external monitor. The window is resizable and the game
  list width is adjustable.
- The day starts at local midnight in the machine's time zone, so a session near midnight can cross into
  the next day.
- Game lists travel between players as JSON files posted on Discord.
- Each game keeps its own account, progress and share button inside its page; the app does not read them.

## Capabilities and Constraints

- Routine page: numbered game list with today's state and each game's streak; the current game's live page;
  "Finished", "Ignore", "Reload", "Reload without blocking"; footer with "N/M finished today" and the
  routine streak; the pick of the day with hover synopses, a trial in the panel, "Add to routine" and
  "Another one"; a resizable sidebar.
- Starter pad: a fresh install starts with no games and shows, in the game panel, a tear-off pad of five
  suggested games (three well known, two off the beaten path) from dles.gg
  with Try, Add, Another one and Next; offline it falls back to a shipped list. "Show starter picks" reopens
  it on an empty routine.
- Settings page: add a game by searching dles.gg by name ("Add by URL" keeps the manual form), edit, remove
  and reorder games (drag handle), shuffle order on launch, import and export of game lists, updates.
- Startup splash, offline page with retry, in-app updater.
- The game page is a native child webview drawn over the app. No app UI may overlap the game panel.
- The app never runs its own code in a game page. Keyboard input reaches the app only while focus is in the
  app's own UI, not in the game.
- Data stays on the machine (SQLite). No accounts, no sync, no telemetry.
- The app must start offline-safe: every asset, fonts included, ships inside the app.
- UI copy is English, every string in `src/strings.ts`. Translations are a backlog item.
- dles.gg is read only through the app's Rust commands; the UI never fetches a URL itself.
- Undecided (backlog): history and share text, result capture, translations, notifications, sync.

## Brand Commitments

- Name: "Desktop Dles", kept.
- Icon: none yet (the default Tauri icon ships today). A real icon is to be made in the new visual world.
- Tone chosen by Ludo (2026-12-15): a warm ritual, with an identity of its own, and a real end moment when
  the routine is done.

## Evidence on Hand

- Real game names and pages: Wordle, Scrandle, Videogamedle, Farflung, and the dles.gg catalog (fixtures
  in `src/dles/fixtures/`).
- No user count, testimonials, reviews or press. Do not invent any.

## Product Principles

1. The routine comes first: the next game still to do is always one action away, and a game that fails to
   load never blocks the rest.
2. The game is the guest: the app frames the game page and never reaches into it.
3. Keeping up is the reward: the streaks and the end of the routine are the moments the app owns.
4. Discovery belongs to the ritual: a new dle is found, tried and added without leaving the routine.
5. Readable on first launch: a player who installs from GitHub with an empty list gets to a working routine
   without help.

## Accessibility & Inclusion

Common sense without a formal standard (Ludo, 2026-12-15): measured contrast, full keyboard use of the
app's own UI, visible focus, and reduced motion respected. The game pages themselves are out of reach.
