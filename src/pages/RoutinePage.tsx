import { Link } from "@tanstack/react-router";
import {
  Check,
  Plus,
  RotateCw,
  ShieldOff,
  Shuffle,
  SkipForward,
} from "lucide-react";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Board } from "../app/Board";
import { IconButton } from "../app/IconButton";
import { useRoutine } from "../app/RoutineProvider";
import { SidebarResizer } from "../app/SidebarResizer";
import { clampSidebarWidth } from "../app/sidebarWidth";
import { useMenuCommands } from "../app/useMenuCommands";
import { gameUrlKey } from "../dles/catalog";
import { PickCard } from "../dles/PickCard";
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
import { stepIndex } from "../routine/routine";
import { strings } from "../strings";
import { DayFooter } from "./routine/DayFooter";
import { DayHead } from "./routine/DayHead";
import { GameList } from "./routine/GameList";

const BUBBLE_ID = "synopsis-bubble";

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
  // Live width during a drag; null means the stored one.
  const [draftWidth, setDraftWidth] = useState<number | null>(null);
  const [windowWidth, setWindowWidth] = useState(window.innerWidth);
  const panelRef = useRef<HTMLDivElement>(null);
  const cardRef = useRef<HTMLElement>(null);
  const { pick, info, busy: pickBusy, add, another } = useDailyPick();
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
  const orderRef = useRef(state.order);
  orderRef.current = state.order;
  const game = state.order[state.current];
  const total = state.order.length;
  const currentStatus = game ? state.statuses.get(game.id) : undefined;
  const finishedCount = state.order.filter(
    (g) => state.statuses.get(g.id) === "finished",
  ).length;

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
  }, []);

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
    setTrying(false);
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
  useMenuCommands(
    {
      finished: () => void answer("finished").catch(console.error),
      ignore: () => void answer("ignored").catch(console.error),
      next: () => step(1),
      previous: () => step(-1),
      reload: () => reloadCurrent(true),
      "reload-unblocked": () => reloadCurrent(false),
    },
    { hasGame: game !== undefined, onRoutine: true },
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

  if (!game) {
    return (
      <main className="empty">
        <p>{strings.routine.empty}</p>
        <Link to="/settings">{strings.routine.emptyLink}</Link>
      </main>
    );
  }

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

  return (
    <div className="routine">
      <aside style={{ width }}>
        <Board>
          <h2 className="sr-only">{strings.aside.title}</h2>
          <DayHead day={state.day} />
          <GameList
            order={state.order}
            statuses={state.statuses}
            current={state.current}
            trying={showTrial}
            streaks={gameStreaks}
            describedId={
              bubble?.key.startsWith("row:") && bubbleText?.synopsis
                ? (bubbleGame?.id ?? null)
                : null
            }
            bubbleId={BUBBLE_ID}
            onSelect={(index) => {
              setTrying(false);
              dispatch({ type: "select", index });
            }}
            onShowBubble={(id, el) => showBubble(`row:${id}`, el)}
            onHideBubble={hideBubble}
          />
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
          <DayFooter
            finished={finishedCount}
            total={total}
            dayStreak={dayStreak}
            endedStreak={endedStreak}
            offline={false}
          />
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
          <header className="panel-header">
            <div className="game-title">
              <strong>{pick.name}</strong>
              <span>{strings.pick.trying}</span>
            </div>
            <IconButton
              label={strings.routine.reload}
              icon={RotateCw}
              onClick={() =>
                reloadGame(PICK_VIEW_ID, pick.url, true).catch(console.error)
              }
            />
            <IconButton
              label={strings.routine.reloadUnblocked}
              icon={ShieldOff}
              onClick={() =>
                reloadGame(PICK_VIEW_ID, pick.url, false).catch(console.error)
              }
            />
            <IconButton
              label={strings.pick.another}
              icon={Shuffle}
              ref={headerAnother.ref}
              disabled={pickBusy}
              onClick={(e) => {
                headerAnother.mark(e);
                another().catch(console.error);
              }}
            />
            <IconButton
              label={strings.pick.add}
              icon={Plus}
              className="primary"
              disabled={pickBusy}
              onClick={addPick}
            />
          </header>
        ) : (
          <header className="panel-header">
            <div className="game-title">
              <strong>{game.name}</strong>
              <span>{game.url}</span>
            </div>
            <span>{strings.routine.position(state.current + 1, total)}</span>
            <IconButton
              label={strings.routine.reload}
              icon={RotateCw}
              onClick={() =>
                reloadGame(game.id, game.url, true).catch(console.error)
              }
            />
            <IconButton
              label={strings.routine.reloadUnblocked}
              icon={ShieldOff}
              onClick={() =>
                reloadGame(game.id, game.url, false).catch(console.error)
              }
            />
            <IconButton
              label={strings.routine.ignore}
              icon={SkipForward}
              aria-pressed={currentStatus === "ignored"}
              disabled={busy}
              onClick={(e) => {
                // A double click would answer the next game too.
                if (e.detail > 1) return;
                answer("ignored").catch(console.error);
              }}
            />
            <IconButton
              label={strings.routine.finished}
              icon={Check}
              className="primary"
              aria-pressed={currentStatus === "finished"}
              disabled={busy}
              onClick={(e) => {
                // A double click would answer the next game too.
                if (e.detail > 1) return;
                answer("finished").catch(console.error);
              }}
            />
          </header>
        )}
        <div className="panel" ref={panelRef} />
      </main>
    </div>
  );
}
