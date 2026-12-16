import { Link } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { Board } from "../app/Board";
import { useRoutine } from "../app/RoutineProvider";
import { SidebarResizer } from "../app/SidebarResizer";
import { clampSidebarWidth } from "../app/sidebarWidth";
import { useMenuCommands } from "../app/useMenuCommands";
import { PickCard, PickExhausted, PickUnavailable } from "../dles/PickCard";
import { useStarterPad } from "../dles/StarterProvider";
import { SynopsisBubble } from "../dles/SynopsisBubble";
import { isAdded } from "../dles/starter";
import { useDailyPick } from "../dles/useDailyPick";
import { useRefocus } from "../dles/useRefocus";
import { dayOutcome, stepIndex } from "../routine/routine";
import { useOnline } from "../startup/useOnline";
import { strings } from "../strings";
import { DayFooter } from "./routine/DayFooter";
import { DayHead } from "./routine/DayHead";
import { DonePage } from "./routine/DonePage";
import { GameList } from "./routine/GameList";
import { PanelHeader } from "./routine/PanelHeader";
import { StarterPad } from "./routine/StarterPad";
import { useBubble } from "./routine/useBubble";
import { type TrialTarget, useGamePanel } from "./routine/useGamePanel";
import { useTear } from "./routine/useTear";

const BUBBLE_ID = "synopsis-bubble";
const MENU_ANSWER_COOLDOWN_MS = 500;

export function RoutinePage() {
  const {
    state,
    dispatch,
    answer,
    busy,
    gameStreaks,
    dayStreak,
    endedStreak,
    sidebarWidth,
    saveSidebarWidth,
    games,
  } = useRoutine();
  const online = useOnline();
  const game = state.order[state.current];
  // Live width during a drag; null means the stored one.
  const [draftWidth, setDraftWidth] = useState<number | null>(null);
  const [windowWidth, setWindowWidth] = useState(window.innerWidth);
  const cardRef = useRef<HTMLElement>(null);
  const {
    pick,
    info,
    busy: pickBusy,
    failed: pickFailed,
    loading: pickLoading,
    exhausted: pickExhausted,
    add,
    another,
    retry,
  } = useDailyPick();
  const starter = useStarterPad();
  const { setPickUrl } = starter;
  // The pad lives above the router: it learns the day's pick from here.
  useEffect(() => setPickUrl(pick?.url ?? null), [setPickUrl, pick?.url]);
  // One trial at a time, for the pick or for a pad page. A pick trial ends with
  // its pick (added, replaced, day change); a pad trial with its page.
  const [trialState, setTrial] = useState<TrialTarget | null>(null);
  const padPages = starter.state.status === "ready" ? starter.state.pages : [];
  const padIndex =
    trialState?.source === "pad"
      ? padPages.findIndex((p) => p.url === trialState.url)
      : -1;
  // A pick trial follows the live pick ("Another one" opens the new one) and
  // ends when there is none. A pad trial ends when the pad no longer holds it.
  const trial: TrialTarget | null =
    trialState?.source === "pick"
      ? pick
        ? { source: "pick", name: pick.name, url: pick.url }
        : null
      : padIndex >= 0
        ? trialState
        : null;
  useEffect(() => {
    if (trialState && trial === null) setTrial(null);
  }, [trialState, trial]);
  const tryPick = () => {
    if (pick) setTrial({ source: "pick", name: pick.name, url: pick.url });
  };
  const tryPad = (index: number) => {
    const page = padPages[index];
    if (page) setTrial({ source: "pad", name: page.name, url: page.url });
  };
  // Leaving a trial for the pad gives the focus back to the pad's Try.
  const padRef = useRef<HTMLElement>(null);
  const focusPadNext = useRef(false);
  const backToPad = () => {
    focusPadNext.current = true;
    setTrial(null);
  };
  useEffect(() => {
    if (trial || !focusPadNext.current) return;
    focusPadNext.current = false;
    padRef.current?.querySelector<HTMLElement>("[data-pad-try]")?.focus();
  }, [trial]);
  const { showTrial, hasPanel, panelRef, reloadCurrent, addPick } =
    useGamePanel({
      game,
      order: state.order,
      trial,
      padOpen: starter.open,
      dispatch,
      add,
    });
  const { bubble, bubbleRef, bubbleGame, bubbleText, showBubble, hideBubble } =
    useBubble({ order: state.order, pick, info });
  const headerAnother = useRefocus(pickBusy);
  const outcome = dayOutcome(state);
  const { phase, showToday, setShowToday } = useTear(outcome);
  const ended = !showToday && outcome !== "open";
  const asideRef = useRef<HTMLElement>(null);
  // Whether the focus sits in the sidebar: a removed list row fires no blur,
  // so the last answer stands until the focus really leaves.
  const sidebarFocus = useRef(false);
  const focusRowNext = useRef(false);
  const total = state.order.length;
  const currentStatus = game ? state.statuses.get(game.id) : undefined;
  const finishedCount = state.order.filter(
    (g) => state.statuses.get(g.id) === "finished",
  ).length;

  // "See today's list" brings the list back: the focus goes to the selected row.
  useEffect(() => {
    if (ended || !focusRowNext.current) return;
    focusRowNext.current = false;
    const rows = asideRef.current?.querySelectorAll<HTMLButtonElement>(
      ".game-list li > button",
    );
    (
      asideRef.current?.querySelector<HTMLButtonElement>(
        '.game-list [aria-current="true"]',
      ) ?? rows?.[0]
    )?.focus();
  }, [ended]);

  useEffect(() => {
    const onResize = () => setWindowWidth(window.innerWidth);
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  // The native menu drives the routine while a game page holds focus. A held
  // key re-fires: `answer` ignores a call while a write is in flight.
  const step = (delta: number) => {
    // Leaving a trial lands on the current game; stepping from the hidden
    // current index would jump over it.
    if (showTrial) {
      setTrial(null);
      return;
    }
    dispatch({
      type: "select",
      index: stepIndex(state.current, delta, total),
    });
  };
  // A held Cmd+Enter must not answer several games: menu answers wait 500 ms.
  const lastMenuAnswer = useRef(0);
  const answerFromMenu = (status: "finished" | "ignored") => {
    const now = Date.now();
    if (now - lastMenuAnswer.current < MENU_ANSWER_COOLDOWN_MS) return;
    lastMenuAnswer.current = now;
    answer(status).catch(console.error);
  };
  useMenuCommands(
    {
      finished: () => answerFromMenu("finished"),
      ignore: () => answerFromMenu("ignored"),
      next: () => step(1),
      previous: () => step(-1),
      reload: () => reloadCurrent(true),
      "reload-unblocked": () => reloadCurrent(false),
    },
    {
      // An open pad with no trial holds no game: the menu has nothing to act on.
      hasGame: game !== undefined && !(starter.open && !showTrial),
      trying: showTrial,
      onRoutine: true,
    },
  );

  const width = clampSidebarWidth(draftWidth ?? sidebarWidth, windowWidth);
  const select = (index: number) => {
    // With the pad open a sidebar click acts as Start, then shows that game.
    if (starter.open) starter.finish().catch(console.error);
    setTrial(null);
    setShowToday(true);
    dispatch({ type: "select", index });
  };
  const footer = (
    <DayFooter
      finished={finishedCount}
      total={total}
      hideCounter={total === 0}
      hideStreak={outcome === "closed"}
      dayStreak={dayStreak}
      endedStreak={endedStreak}
      offline={!online}
    />
  );
  const list = (withBubble: boolean) => (
    <GameList
      order={state.order}
      statuses={state.statuses}
      current={state.current}
      trying={showTrial}
      streaks={gameStreaks}
      describedId={
        withBubble && bubble?.key.startsWith("row:") && bubbleText?.synopsis
          ? (bubbleGame?.id ?? null)
          : null
      }
      bubbleId={BUBBLE_ID}
      onSelect={select}
      onShowBubble={(id, el) => showBubble(`row:${id}`, el)}
      onHideBubble={hideBubble}
    />
  );
  const emptyList = (
    <div className="empty-list">
      <p>{strings.routine.empty}</p>
      <Link to="/settings">{strings.routine.addGame}</Link>
      <Link to="/settings">{strings.routine.importList}</Link>
    </div>
  );
  // Today's page, still in its last state, lifting off while tomorrow's shows.
  const sheet =
    phase === "idle" ? undefined : (
      <div className={`page tear-sheet ${phase}`} aria-hidden="true" inert>
        <DayHead day={state.day} />
        {list(false)}
        {footer}
      </div>
    );

  // The tried page of the pad.
  const padPage = trial?.source === "pad" ? padPages[padIndex] : undefined;
  const padLoved = padPage?.loved ?? null;
  const padAdded = padPage ? isAdded(padPage, games) : false;

  let pageClass: string | undefined;
  if (ended) pageClass = outcome === "closed" ? "ended closed" : "ended";

  return (
    <div className="routine">
      <aside
        ref={asideRef}
        style={{ width }}
        onFocusCapture={() => {
          sidebarFocus.current = true;
        }}
        onBlurCapture={(e) => {
          sidebarFocus.current =
            e.relatedTarget instanceof Node &&
            e.currentTarget.contains(e.relatedTarget);
        }}
      >
        <Board
          pageClass={pageClass}
          sheet={sheet}
          stub={ended && outcome === "closed"}
        >
          {ended ? (
            <DonePage
              outcome={outcome}
              day={state.day}
              dayStreak={dayStreak}
              finished={finishedCount}
              ignored={total - finishedCount}
              flip={phase !== "idle"}
              takeFocus={sidebarFocus.current}
              onSeeToday={() => {
                focusRowNext.current = true;
                setShowToday(true);
              }}
            />
          ) : (
            <>
              <h2 className="sr-only">{strings.aside.title}</h2>
              <DayHead day={state.day} />
              {total === 0 ? emptyList : list(true)}
            </>
          )}
          {pick && (
            <PickCard
              ref={cardRef}
              pick={pick}
              busy={pickBusy}
              trying={showTrial}
              describedBy={
                bubble?.key === "pick" && bubbleText?.synopsis
                  ? BUBBLE_ID
                  : undefined
              }
              onTry={tryPick}
              onAdd={addPick}
              onAnother={() => another().catch(console.error)}
              onFocusIn={() =>
                cardRef.current && showBubble("pick", cardRef.current, true)
              }
              onFocusOut={hideBubble}
            />
          )}
          {!pick && pickFailed && (
            <PickUnavailable onRetry={retry} busy={pickLoading} />
          )}
          {!pick && pickExhausted && <PickExhausted />}
          {bubble && bubbleText?.synopsis && (
            <SynopsisBubble
              ref={bubbleRef}
              id={BUBBLE_ID}
              name={bubbleText.name}
              synopsis={bubbleText.synopsis}
              top={bubble.top}
              above={bubble.above}
            />
          )}
          {footer}
        </Board>
      </aside>
      <SidebarResizer
        width={width}
        onDrag={(w) => setDraftWidth(clampSidebarWidth(w, window.innerWidth))}
        onCommit={(w) => {
          const next = clampSidebarWidth(w, window.innerWidth);
          setDraftWidth(null);
          saveSidebarWidth(next).catch(console.error);
        }}
      />
      <main>
        {starter.open && !trial ? (
          <StarterPad
            ref={padRef}
            state={starter.state}
            routine={games}
            busy={starter.busy}
            swappable={starter.swappable}
            torn={starter.torn}
            onAdd={(i) => starter.add(i).catch(console.error)}
            onUndo={(i) => starter.undo(i).catch(console.error)}
            onNext={starter.next}
            onGoto={starter.goto}
            onAnother={starter.another}
            onTry={tryPad}
            onStart={() => starter.finish().catch(console.error)}
            onSkip={() => starter.finish().catch(console.error)}
            onTorn={starter.endTear}
          />
        ) : (
          <>
            {trial?.source === "pad" ? (
              <PanelHeader
                kind="pad-trial"
                name={trial.name}
                url={trial.url}
                loved={padLoved}
                added={padAdded}
                busy={starter.busy}
                onReload={() => reloadCurrent(true)}
                onAdd={() => {
                  // Back on the pad's page, which tears off once added.
                  starter.add(padIndex).catch(console.error);
                  backToPad();
                }}
                onBack={backToPad}
              />
            ) : trial && pick ? (
              <PanelHeader
                kind="trial"
                name={pick.name}
                url={pick.url}
                busy={pickBusy}
                anotherRef={headerAnother.ref}
                onReload={() => reloadCurrent(true)}
                onAnother={(e) => {
                  headerAnother.mark(e);
                  another().catch(console.error);
                }}
                onAdd={addPick}
                onBack={starter.open ? backToPad : undefined}
              />
            ) : game ? (
              <PanelHeader
                kind="game"
                name={game.name}
                url={game.url}
                position={strings.routine.position(state.current + 1, total)}
                status={currentStatus}
                busy={busy}
                onReload={() => reloadCurrent(true)}
                onIgnore={(e) => {
                  // A double click would answer the next game too.
                  if (e.detail > 1) return;
                  answer("ignored").catch(console.error);
                }}
                onFinish={(e) => {
                  if (e.detail > 1) return;
                  answer("finished").catch(console.error);
                }}
              />
            ) : null}
            {hasPanel ? (
              <div className="panel" ref={panelRef} />
            ) : (
              <div className="welcome">
                <p>{strings.routine.welcome}</p>
                {total === 0 && (
                  <button
                    type="button"
                    className="welcome-reopen"
                    onClick={starter.reopen}
                  >
                    {strings.starter.reopen}
                  </button>
                )}
              </div>
            )}
          </>
        )}
      </main>
    </div>
  );
}
