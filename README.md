# Desktop Dles

A personal macOS and Windows app for a daily routine of web games, the "dles" such as Wordle,
Scrandle, Videogamedle or Farflung. The game list is on the left, the current game is played on the
right in the same window, and the "Finished" and "Ignore" buttons record how each game went today.
The app keeps a streak per game and a routine streak, stored on the machine. Built with Tauri 2,
React and SQLite.

![The routine: four of six games finished, Globle playing in the panel, a 12-day routine streak](docs/screenshots/routine-light.png)

Scope and non-goals are in the [MVP spec](docs/superpowers/specs/2026-11-03-mvp-design.md); each later
feature has its own spec in `docs/superpowers/specs/`. `PRODUCT.md` says who the app is for, and
`DESIGN.md` describes its look.

## What it does

- The numbered list on the left shows today's state and each game's
  streak; the current game plays on the right. "Finished" and "Ignore" record the game and move to the
  next one still to do. When the last game is answered, the day's page tears off and shows the routine
  streak.
- A pick of the day shows one game from [dles.gg](https://dles.gg) each day, below the list. Try it in
  the panel, add it, or draw another one.
- A fresh install starts with no games and shows a tear-off pad of five games from
  dles.gg, three well known and two off the beaten path, each with its categories, description and
  loved count. Try one, add the ones you like, and start with as many as you want. Offline, the pad
  draws from a shipped list.
- Keyboard shortcuts work while a game page has focus: Finished `⌘↩`, Ignore `⌘⇧↩`, next and
  previous game `⌘]` and `⌘[`, Reload `⌘R`, Reload without blocking `⌘⇧R`, Settings `⌘,`, routine
  `⌘1`. On Windows, `Ctrl` replaces `⌘`.
- Settings adds a game by searching dles.gg by name; "Add by URL" takes any `https://` address.
- Settings offers a light theme, a dark theme, or the system's.
- Game lists can be shared, and games load with ads and cookie banners filtered out (both below).

| Starter picks on a fresh install                                                                                                   | The end of the day                                                                                          |
| ---------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| ![The starter pad: Krillion, a well-known trivia game, with Try, Add, Another one and Next](docs/screenshots/starter-pad-dark.png) | ![Routine done: a 13-day streak, six games finished, in the dark theme](docs/screenshots/day-done-dark.png) |

## Install

Download the `.dmg` (macOS, Apple Silicon) or the `.exe` (Windows) from the
[latest release](https://github.com/ludovic-noirault/desktop-dles/releases).

Install the first release that carries the updater (v0.3.0) by hand. Later releases arrive through
the app, in Settings.

The app is not signed with a paid certificate, so both systems warn on first launch.

- macOS: the app is ad-hoc signed and not notarized. Open it once, then go to System Settings >
  Privacy & Security and click Open Anyway.
- Windows: the installer is unsigned. SmartScreen shows "Windows protected your PC": click
  "More info", then "Run anyway".

## Develop

- macOS with the Xcode Command Line Tools
- Rust stable, installed with rustup. Homebrew's `rustup` formula is keg-only, so add
  `/opt/homebrew/opt/rustup/bin` to your PATH.
- Node 24
- pnpm

## Run

```bash
pnpm install
pnpm tauri dev
```

## Checks

```bash
pnpm test                                   # unit tests (Vitest)
pnpm lint                                   # Biome
pnpm build                                  # type-check and bundle the frontend
(cd src-tauri && cargo test)
(cd src-tauri && cargo clippy -- -D warnings)
```

`docs/agents/verify.md` lists the same commands for the pre-push hook.

## Releases

Merging a `feat/*` pull request into `main` releases a minor version, a `fix/*` one a patch version.
Other branch types release nothing. The rules are in `scripts/release.ts`, the pipeline in
`.github/workflows/release.yml`.

Builds sign their updater artifacts, so a release needs two repository secrets:
`TAURI_SIGNING_PRIVATE_KEY` and `TAURI_SIGNING_PRIVATE_KEY_PASSWORD`. The matching public key sits in
`pubkey` in `src-tauri/tauri.conf.json`. Before the draft goes public, the `publish` job builds
`latest.json` from the uploaded `.sig` files (`scripts/updater-json.ts`) and attaches it to the
release.

If a build fails, the release stays a draft. Use "Re-run failed jobs" in the Actions tab, never
"Re-run all jobs": that would recompute the version and push a second tag.

If `publish` itself is broken (a re-run reuses the original workflow file and commit), recover by
hand from the repo root:

```bash
V=X.Y.Z
gh release download "v$V" --pattern '*.sig' --dir sigs
REPO=ludovic-noirault/desktop-dles \
NOTES="$(gh release view "v$V" --json body --jq .body)" \
ASSETS="$(gh release view "v$V" --json assets --jq '.assets[].name')" \
  node scripts/updater-json.ts sigs "$V" > latest.json
gh release upload "v$V" latest.json --clobber
gh release edit "v$V" --draft=false --latest
rm -r sigs latest.json
```

## Sharing games

Settings › My games › Export… saves the checked games to `desktop-dles-games.json`. Settings › My games
› Import… reads such a file, dropped or chosen, and adds its games to your list, skipping the ones
already in it.

## Content blocking

Games load with ads, trackers and cookie banners filtered out, using EasyList, EasyPrivacy and the
EasyList Cookie List. The lists are bundled in `src-tauri/filters/`, and `node scripts/update-filters.ts`
refreshes them. The lists change only through that script. On macOS the app blocks requests and hides
page elements through WebKit content rule lists. On Windows it blocks requests, ad iframes included, but
cannot hide elements, so a banner served from the game's own site can stay. If a game breaks, "Reload
without blocking" next to "Reload" reloads it unfiltered until the app quits; the other games stay
filtered. The first launch after the lists change compiles the rules (several seconds on macOS), and a
game opened in that time loads unfiltered; a plain "Reload" then applies the rules.

EasyList and EasyPrivacy are by The EasyList authors, used under CC BY-SA 3.0 (they are dual-licensed
with GPLv3). The EasyList Cookie List is by The EasyList authors, used under CC BY 3.0.

## The `unstable` Tauri feature

Each game is a child webview added to the main window, which puts the list and the game side by side
in one window. Tauri only offers this API behind the `unstable` Cargo feature, and it may change
between Tauri releases, so read the Tauri changelog before upgrading. The reasoning is in
[ADR 0001](docs/adr/0001-tauri-multiwebview.md).

Games use their own session store, separate from your browser, so you sign in again inside the app.
