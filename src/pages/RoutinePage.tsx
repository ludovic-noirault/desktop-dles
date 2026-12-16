import { Link } from "@tanstack/react-router";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Board } from "../app/Board";
import { useRoutine } from "../app/RoutineProvider";
import { SidebarResizer } from "../app/SidebarResizer";
import { clampSidebarWidth } from "../app/sidebarWidth";
import { useMenuCommands } from "../app/useMenuCommands";
import { gameUrlKey } from "../dles/catalog";
import { PickCard, PickExhausted, PickUnavailable } from "../dles/PickCard";
import { indexOfGame } from "../dles/pick";
import { SynopsisBubble } from "../dles/SynopsisBubble";
import { useDailyPick } from "../dles/useDailyPick";
import { useRefocus } from "../dles/useRefocus";
import {
  closeGame,
  hideGames,
  type PanelBounds,
  PICK_VIEW_ID,
  reloadGame,
  setGameBounds,
  showGame,
} from "../games/gameViews";
import { dayOutcome, stepIndex } from "../routine/routine";
import { useOnline } from "../startup/useOnline";
import { strings } from "../strings";
import { DayFooter } from "./routine/DayFooter";
import { DayHead } from "./routine/DayHead";
import { DonePage } from "./routine/DonePage";
import { GameList } from "./routine/GameList";
import { PanelHeader } from "./routine/PanelHeader";
import { useTear } from "./routine/useTear";

const BUBBLE_ID = "synopsis-bubble";
const MENU_ANSWER_COOLDOWN_MS = 500;

function boundsOf(el: HTMLElement): PanelBounds {
  const { x, y, width, height } = el.getBoundingClientRect();
  return { x, y, width, height, viewportHeight: window.innerHeight };
}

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
  } = useRoutine();
  const online = useOnline();
  // Live width during a drag; null means the stored one.
  const [draftWidth, setDraftWidth] = useState<number | null>(null);
  const [windowWidth, setWindowWidth] = useState(window.innerWidth);
  const panelRef = useRef<HTMLDivElement>(null);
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
  // Which synopsis bubble shows: a routine row, the pick card, or none.
  const [bubble, setBubble] = useState<{
    key: string;
    top: number;
    above: boolean;
    // Top of the anchor, where the bubble goes once flipped above it.
    anchorTop: number;
  } | null>(null);
  const bubbleRef = useRef<HTMLDivElement>(null);
  // Trying shows the pick in its own webview without touching the routine.
  const [trying, setTrying] = useState(false);
  const showTrial = trying && pick !== null;
  // URL loaded in `game-0`, null when that webview does not exist.
  const trialUrl = useRef<string | null>(null);
  // URL of a pick being added from the trial: select it once it is in the routine.
  const pendingSelect = useRef<string | null>(null);
  const pickUrl = pick?.url ?? null;
  const headerAnother = useRefocus(pickBusy);
  const outcome = dayOutcome(state);
  const { phase, showToday, setShowToday } = useTear(outcome);
  const ended = !showToday && outcome !== "open";
  const asideRef = useRef<HTMLElement>(null);
  // Whether the focus sits in the sidebar: a removed list row fires no blur,
  // so the last answer stands until the focus really leaves.
  const sidebarFocus = useRef(false);
  const focusRowNext = useRef(false);
  const orderRef = useRef(state.order);
  orderRef.current = state.order;
  const game = state.order[state.current];
  // Without a game and without a trial the panel holds the welcome, not a webview.
  const hasPanel = game !== undefined || showTrial;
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

  // A pick that vanishes (added, day change, hidden) or is replaced ends its
  // trial: `game-0` is closed so a later pick never reuses the old page.
  // Declared before the panel effect so a close is queued before a new show.
  useEffect(() => {
    if (trialUrl.current !== null && trialUrl.current !== pickUrl) {
      trialUrl.current = null;
      closeGame(PICK_VIEW_ID).catch(console.error);
    }
    if (pickUrl === null) setTrying(false);
  }, [pickUrl]);

  // Never awaited: the native webview loads on its own.
  useEffect(() => {
    if (!panelRef.current) {
      hideGames().catch(console.error);
      return;
    }
    if (trying && pickUrl) {
      trialUrl.current = pickUrl;
      showGame(PICK_VIEW_ID, pickUrl, boundsOf(panelRef.current)).catch(
        console.error,
      );
      return;
    }
    // After "Add to routine" from the trial the pick is in the routine: select
    // it now instead of showing the previous game for a frame. The render that
    // follows shows it, so the queue is close(0) then show(added).
    const added = pendingSelect.current;
    const index = added ? indexOfGame(orderRef.current, added) : -1;
    if (index >= 0) {
      pendingSelect.current = null;
      dispatch({ type: "select", index });
      return;
    }
    if (game) {
      showGame(game.id, game.url, boundsOf(panelRef.current)).catch(
        console.error,
      );
    }
  }, [game, trying, pickUrl, dispatch]);

  // Separate from the effect above so switching games does not hide first.
  // gameViews runs commands in call order, so under StrictMode the last show wins.
  // biome-ignore lint/correctness/useExhaustiveDependencies: the panel div only exists while `hasPanel`, so the observer must be re-attached when it appears
  useEffect(() => {
    const panel = panelRef.current;
    if (!panel) return;
    // One call in flight, latest bounds win: gameViews serialises every call,
    // so a drag would otherwise queue one IPC round trip per frame whenever a
    // round trip outlasts a frame.
    let frame = 0;
    let inFlight = false;
    let pending: PanelBounds | null = null;
    let cancelled = false;
    const send = (bounds: PanelBounds) => {
      inFlight = true;
      setGameBounds(bounds)
        .catch(console.error)
        .finally(() => {
          inFlight = false;
          if (pending && !cancelled) {
            const next = pending;
            pending = null;
            send(next);
          }
        });
    };
    const observer = new ResizeObserver(() => {
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        const bounds = boundsOf(panel);
        if (inFlight) pending = bounds;
        else send(bounds);
      });
    });
    observer.observe(panel);
    return () => {
      cancelled = true;
      pending = null;
      observer.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [hasPanel]);

  // A row near the bottom of the list would push its bubble out of the
  // page (the positioned `.page`): flip it above the row once its
  // real height is known.
  useLayoutEffect(() => {
    const el = bubbleRef.current;
    const page = el?.offsetParent;
    if (!bubble || bubble.above || !el || !(page instanceof HTMLElement))
      return;
    if (el.offsetTop + el.offsetHeight > page.clientHeight) {
      setBubble({ ...bubble, above: true, top: bubble.anchorTop });
    }
  }, [bubble]);

  useEffect(() => {
    const onResize = () => setWindowWidth(window.innerWidth);
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  // A trial does not survive leaving the page: game-0 would keep a stale URL.
  useEffect(
    () => () => {
      trialUrl.current = null;
      hideGames().catch(console.error);
      closeGame(PICK_VIEW_ID).catch(console.error);
    },
    [],
  );

  // The native menu drives the routine while a game page holds focus. A held
  // key re-fires: `answer` ignores a call while a write is in flight.
  const step = (delta: number) => {
    // Leaving a trial lands on the current game; stepping from the hidden
    // current index would jump over it.
    if (trying) {
      setTrying(false);
      return;
    }
    dispatch({
      type: "select",
      index: stepIndex(state.current, delta, total),
    });
  };
  const reloadCurrent = (blocking: boolean) => {
    const [id, url] =
      showTrial && pick ? [PICK_VIEW_ID, pick.url] : [game?.id, game?.url];
    if (id !== undefined && url)
      reloadGame(id, url, blocking).catch(console.error);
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
    { hasGame: game !== undefined, trying, onRoutine: true },
  );

  const tryPick = () => setTrying(true);
  const addPick = () => {
    if (trying && pick) pendingSelect.current = pick.url;
    add()
      .then((ran) => {
        if (!ran) pendingSelect.current = null;
      })
      .catch((error) => {
        pendingSelect.current = null;
        console.error(error);
      });
  };

  // The pick keeps the synopsis it was stored with; routine rows use the cache.
  const bubbleGame = bubble?.key.startsWith("row:")
    ? state.order.find((g) => `row:${g.id}` === bubble.key)
    : undefined;
  const bubbleText = bubble
    ? bubble.key === "pick"
      ? pick && { name: pick.name, synopsis: pick.synopsis }
      : bubbleGame && {
          name: bubbleGame.name,
          synopsis: info.get(gameUrlKey(bubbleGame.url) ?? "")?.synopsis,
        }
    : null;

  // The bubble is positioned inside `.page`: measure the anchor against it,
  // not against whichever ancestor happens to be positioned.
  const showBubble = (key: string, el: HTMLElement, above = false) => {
    const page = el.closest(".page");
    if (!(page instanceof HTMLElement)) return;
    const anchorTop =
      el.getBoundingClientRect().top - page.getBoundingClientRect().top;
    setBubble({
      key,
      top: above ? anchorTop : anchorTop + el.offsetHeight,
      above,
      anchorTop,
    });
  };
  const hideBubble = () => setBubble(null);

  const width = clampSidebarWidth(draftWidth ?? sidebarWidth, windowWidth);
  const select = (index: number) => {
    setTrying(false);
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
  const list = (inert: boolean) => (
    <GameList
      order={state.order}
      statuses={state.statuses}
      current={state.current}
      trying={showTrial}
      streaks={gameStreaks}
      describedId={
        !inert && bubble?.key.startsWith("row:") && bubbleText?.synopsis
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
        {list(true)}
        {footer}
      </div>
    );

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
          pageClass={
            ended
              ? outcome === "closed"
                ? "ended closed"
                : "ended"
              : undefined
          }
          sheet={sheet}
          stub={ended && outcome === "closed"}
        >
          {outcome !== "open" && ended ? (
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
              {total === 0 ? emptyList : list(false)}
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
        {showTrial && pick ? (
          <PanelHeader
            kind="trial"
            name={pick.name}
            url={pick.url}
            busy={pickBusy}
            anotherRef={headerAnother.ref}
            onReload={() =>
              reloadGame(PICK_VIEW_ID, pick.url, true).catch(console.error)
            }
            onAnother={(e) => {
              headerAnother.mark(e);
              another().catch(console.error);
            }}
            onAdd={addPick}
          />
        ) : game ? (
          <PanelHeader
            kind="game"
            name={game.name}
            url={game.url}
            position={strings.routine.position(state.current + 1, total)}
            status={currentStatus}
            busy={busy}
            onReload={() =>
              reloadGame(game.id, game.url, true).catch(console.error)
            }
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
          <p className="welcome">{strings.routine.welcome}</p>
        )}
      </main>
    </div>
  );
}
