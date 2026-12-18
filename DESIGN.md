---
name: Desktop Dles
description: A page-a-day tear-off calendar for a daily routine of web games, in newsprint, black ink and calendar red, hung from a slate board.
colors:
  paper: "#fbfaf7"
  ink: "#141414"
  muted: "#5c6065"
  rule: "#8b8f94"
  board: "#56687a"
  board-ink: "#ffffff"
  calendar-red: "#d42a1f"
  red-pressed: "#9f1f17"
  error: "#b3261e"
  plate: "#141414"
  plate-ink: "#fbfaf7"
  plate-muted: "#c7c7c7"
  disabled-ink: "#6a6e73"
  stub: "#fbfaf7"
  paper-dark: "#1b1c1e"
  ink-dark: "#ecebe6"
  board-dark: "#36424f"
  red-ink-dark: "#f2574b"
typography:
  display-date:
    fontFamily: "Barlow Condensed, Barlow, system-ui, sans-serif"
    fontSize: "150px"
    fontWeight: 800
    lineHeight: 0.86
    letterSpacing: "-0.02em"
  display-title:
    fontFamily: "Barlow Condensed, Barlow, system-ui, sans-serif"
    fontSize: "34px"
    fontWeight: 800
    lineHeight: 1
    letterSpacing: "0.02em"
  headline:
    fontFamily: "Barlow Condensed, Barlow, system-ui, sans-serif"
    fontSize: "2rem"
    fontWeight: 800
    lineHeight: 1.05
    letterSpacing: "0.04em"
  numeral:
    fontFamily: "Barlow Condensed, Barlow, system-ui, sans-serif"
    fontSize: "24px"
    fontWeight: 800
    lineHeight: 1
  label:
    fontFamily: "Barlow Condensed, Barlow, system-ui, sans-serif"
    fontSize: "15px"
    fontWeight: 800
    letterSpacing: "0.16em"
  body:
    fontFamily: "Barlow, system-ui, sans-serif"
    fontSize: "15px"
    fontWeight: 400
  action:
    fontFamily: "Barlow, system-ui, sans-serif"
    fontSize: "15px"
    fontWeight: 600
rounded:
  page: "3px"
  control: "4px"
  base-button: "6px"
  bubble: "8px"
spacing:
  hairline: "6px"
  sm: "10px"
  md: "16px"
  page-x: "22px"
  panel-x: "26px"
  row: "38px"
components:
  game-row-current:
    backgroundColor: "{colors.plate}"
    textColor: "{colors.plate-ink}"
    rounded: "{rounded.control}"
    height: "{spacing.row}"
  action-header:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    typography: "{typography.action}"
    rounded: "{rounded.control}"
    height: "40px"
    padding: "0 14px"
  action-header-go:
    backgroundColor: "{colors.calendar-red}"
    textColor: "{colors.board-ink}"
    rounded: "{rounded.control}"
    height: "40px"
  action-header-go-pressed:
    backgroundColor: "{colors.red-pressed}"
  pick-action:
    textColor: "{colors.ink}"
    rounded: "{rounded.control}"
    padding: "6px 9px"
  page:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    rounded: "{rounded.page}"
    padding: "18px 22px 16px"
  panel-header:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    height: "70px"
    padding: "0 26px"
  board:
    backgroundColor: "{colors.board}"
    textColor: "{colors.board-ink}"
    padding: "0 16px 16px"
---

# Design System: Desktop Dles

## Overview

**Creative North Star: "The Page-a-Day Calendar"**

Each routine day is one page of a tear-off calendar. Today's date owns the top of the sidebar, the games are the day's entries, and answering the last game tears the page off onto tomorrow. A slate cardboard board binds the window's left edge with the stubs of torn pages along its top; below it hangs a near-white newsprint page in black ink. The build confirms this: `.routine aside` is the board, `.page` is the paper with a single lifted shadow, `.stubs` is a strip of twelve clipped remnants.

The mood is a warm ritual with a character of its own, never a cold pro tool and never loud gamification. Heavy condensed numerals carry the date, counts and streaks; text stays in a plain humanist sans. Appearance follows the system: the same world renders light (newsprint) and dark (charcoal newsprint, off-white ink, a deeper board, the same red).

Rejected by the contract: a neutral source-list sidebar, system type, one accent blue with check icons, cream paper, confetti.

**Key Characteristics:**
- Slate board, near-white paper, black ink. Calendar red is rationed.
- Condensed display numerals at 24 to 150 px; one 15 px text size in the list.
- The current game is a reversed ink plate that slides between rows.
- Motion is paper only: the tear and the page turn, short, unbounced, a plain swap under reduced motion.
- The game webview owns the right side; no app element overlaps it.

## Colors

A restrained newsprint palette: one neutral family, one slate board, one red. Every colour lives in `src/tokens.css`, and `src/theme/contrast.test.ts` checks the pairs.

### Primary
- **Calendar Red** (#d42a1f): The weekday, the day's ticks and the one primary action (Finished). Fills and graphics. Red text uses a separate `--red-ink` token, which equals the red in light and lifts to #f2574b in dark. Pressed state is #9f1f17.

### Neutral
- **Newsprint** (#fbfaf7, dark #1b1c1e): The page and the panel header. Near-white, never cream.
- **Ink** (#141414, dark #ecebe6): All text, the header's 2 px underline, outlined buttons, the focus ring.
- **Muted** (#5c6065, dark #a4a7ab): Numbers, streaks, host. A token, never opacity.
- **Rule** (#8b8f94, dark #6f7377): List separators, the pick's top rule, scrollbar thumbs.
- **Slate Board** (#56687a, dark #36424f): The sidebar's cardboard, with ink #ffffff (dark #f4f3ef).
- **Reversed Plate** (#141414, dark #ecebe6): The current-game row, text #fbfaf7 (dark #141414), muted #c7c7c7 (dark #4a4d52).
- **Error** (#b3261e, dark #ff8a80) and **Disabled** ink #6a6e73 with border #8b8f94: tokens that replace opacity on text.
- **Stub** (#fbfaf7, dark #5d6670): The torn remnants on the board's top edge, lifted in dark so they read.

### Named Rules
**The Rationed Red Rule.** Red appears on the weekday, the ticks and Finished, nowhere else. The position label "Game 4 of 8" is ink.
**The Token Not Opacity Rule.** Secondary and disabled text use a muted or disabled token with a measured contrast pair; never an opacity on text.
**The Ink Focus Rule.** Focus is drawn in ink (off-white in dark), never in a blue.

## Typography

**Display Font:** Barlow Condensed (800 and 600), with Barlow then system-ui as fallback.
**Body Font:** Barlow (400, 600, 700), with system-ui as fallback.

Both ship in the app as woff2 (latin and latin-ext) from `src/fonts.css`; the app starts offline-safe. Condensed heavy caps give the calendar its printed voice; Barlow keeps reading text plain.

### Hierarchy
- **Display date** (800, 150 px, line-height 0.86, tracking -0.02em): The day number on the page.
- **End-screen numeral** (800, up to 130 px, sized to the digit count in a container): The routine streak on the done screen.
- **Display title** (800, 34 px, caps, tracking 0.02em): The game name in the panel header, ellipsized.
- **Headline** (800, 2rem, tracking 0.04em, caps): Page titles such as Settings; 1.15 to 1.6rem for pick and dialog headings.
- **Numeral** (800, 24 px): Counts and streak figures in the footer, words beside them stay text.
- **Label** (800, 15 px, caps, tracking 0.16em): The board binding with the app name; the year in 600.
- **Body** (400, 15 px, tabular figures): The game list, one size for every row.
- **Action** (600, 13 to 15 px): Button and link text.

## Layout

A two-pane window: a resizable sidebar (default 352 px, keyboard-usable resizer) on the left, the game webview and its 70 px newsprint header on the right. The sidebar stacks the board binding (54 px), the stub strip, then the page: weekday, day number, month, a perforation, the numbered list, the pick, and a footer. Page padding is 18/22/16 px; the header uses 26 px side padding and 16 px gaps. List rows are a fixed 38 px grid (22 px number, 16 px tick, text, streak) with a 10 px gap. Spacing runs on 6, 8, 10, 16, 22, 26 px steps. The game panel never gets narrower than 640 px (the sidebar stops short of it, and the window's minimum width is 820 px). A container query on the panel sheds header detail on the way down: the pick trial's Another one and Back turn icon-only with a tip under 960 px, the shortcut hints go under 810 px, and the host under 780 px. The only other breakpoint-like logic is a container query on the done screen's numeral; there are no viewport breakpoints.

## Elevation & Depth

Paper is lifted off the board with one shadow; everything else is flat and framed by ink lines.

**Shadow Vocabulary**
- **Paper lift:** `0 1px 0 rgb(0 0 0 / 0.15), 0 10px 18px rgb(0 0 0 / 0.18)` (dark 0.4 and 0.45), on the page and dialogs.
- **Pop:** `0 4px 16px rgb(0 0 0 / 0.25)`, on the synopsis bubble only.
- **Scrim:** `rgb(0 0 0 / 0.4)` (dark 0.6) behind dialogs.

### Named Rules
**The One Lift Rule.** Only paper sits above the board, and it takes the paper lift. Controls never carry a shadow.

## Shapes

Small, near-square corners: 3 px on the paper's lower edge, 4 px on controls and the plate, 6 px on the base button, 8 px on the synopsis bubble. Controls are outlined at 1.5 px in ink, not filled. Torn edges (the stubs, the tear animation) are `clip-path` polygons, each stub with its own width, depth and tooth.

## Components

### Game list
Numbered entries in one text size. A done game takes a red tick, an ignored game a grey strike, the current game the sliding reversed plate (4 px radius, 200 ms ease-out). Streak sits right-aligned in muted tabular figures.

### Header actions
Outlined ink buttons, 40 px high, 4 px radius, 1.5 px ink border, with a visible label and a muted kbd hint. Finished is the single red action (fill #d42a1f, white text, inset ring when pressed). Reload and Ignore are plain ink outlines; Ignore pressed inverts to ink fill.

### Pick of the day
Printed on the page under a 1 px rule, no box. One condensed caps heading line "PICK OF THE DAY: <Game>" with the game's own case, then three labelled ink-outline buttons on one row (Try, Add to routine, Another one). A short page-turn animation (240 ms) swaps it.

### Starter pad
A tear-off pad of five games on the `--desk` ground of the game panel, ink only (no red). Above it, one stub per page: ragged paper with a 1.5 px `--muted` edge, the current page's stub in ink, an added page's stub torn down to a sliver. The sheet stacks over two offset sheets and shows the game's name at day-number scale in condensed 800 caps (shrinking with its length), a dotted perforation, a five-line description and the loved count. Actions are ink outlines; the last page's "Start with N games" is the ink plate. Add plays the end-of-day tear-off, Another one the page-turn; under reduced motion both are plain swaps.

### Board binding and stubs
A 54 px binding row with the app name and year in tracked condensed caps, over a strip of twelve irregular torn stubs.

### Settings and dialogs
Paper panels with the paper lift, a heavy condensed title, hairline-separated rows. A disabled control keeps a dashed `--disabled-border` frame and muted ink.

### Game search
Printed like the pick of the day: an "ADD A GAME" heading in condensed 800 caps under a 1 px rule, then a 40 px field framed in 1.5 px ink with a search icon, its focus ring drawn on the frame. Suggestions sit in the flow under it, no overlay or shadow, and read as a printed index: the name in Barlow 600, 2 px dotted leaders, the category in condensed 600 small caps in muted ink. The active option takes the reversed plate; hover draws a 1.5 px ink outline; a game already in the routine is muted, reads "Already in your list" and cannot be chosen. "Add by URL" and "Add it by URL" are the pick's small ink-outline actions.

### Focus and selection
`:focus-visible` is a 2 px ink outline with 3 px offset; selection is ink on paper; scrollbars are thin and take the rule colour.

## Do's and Don'ts

### Do:
- **Do** keep colour in `src/tokens.css` and add a contrast pair for any new text token.
- **Do** carry numerals (dates, counts, streaks) in Barlow Condensed 800, and words in Barlow.
- **Do** keep red to the weekday, the ticks and the Finished action.
- **Do** keep a game's own name casing in headings, except the panel header where caps are specified.
- **Do** move only paper (tear, page turn) in 150 to 560 ms with no bounce, and swap plainly under `prefers-reduced-motion`.
- **Do** keep the game webview free of any overlapping app element, tooltips included.

### Don't:
- **Don't** use opacity to mute or disable text.
- **Don't** draw focus in blue or add a second accent hue.
- **Don't** box the pick or nest bordered cards inside the page.
- **Don't** use confetti, bounce or celebratory gamification.
- **Don't** add shadows to controls.
