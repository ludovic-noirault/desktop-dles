import { type Dispatch, useEffect, useRef } from "react";
import { indexOfGame } from "../../dles/pick";
import {
  closeGame,
  hideGames,
  type PanelBounds,
  PICK_VIEW_ID,
  reloadGame,
  setGameBounds,
  showGame,
} from "../../games/gameViews";
import type { Game, RoutineAction } from "../../routine/types";

/** What the trial webview (`game-0`) shows: the daily pick or a starter pad page. */
export type TrialTarget = {
  source: "pick" | "pad";
  name: string;
  url: string;
};

function boundsOf(el: HTMLElement): PanelBounds {
  const { x, y, width, height } = el.getBoundingClientRect();
  return { x, y, width, height, viewportHeight: window.innerHeight };
}

/**
 * Keeps the native game webview in step with the page: which game shows, the
 * trial of the pick or of a pad page, and the bounds of the `.panel` div it sits over.
 */
export function useGamePanel(args: {
  game: Game | undefined;
  order: Game[];
  trial: TrialTarget | null;
  padOpen: boolean;
  dispatch: Dispatch<RoutineAction>;
  add: () => Promise<boolean>;
}) {
  const { game, order, trial, padOpen, dispatch, add } = args;
  const panelRef = useRef<HTMLDivElement>(null);
  // A trial shows a game in its own webview without touching the routine.
  const showTrial = trial !== null;
  const trialTarget = trial?.url ?? null;
  // URL loaded in `game-0`, null when that webview does not exist.
  const trialUrl = useRef<string | null>(null);
  // URL of a pick being added from the trial: select it once it is in the routine.
  const pendingSelect = useRef<string | null>(null);
  const orderRef = useRef(order);
  orderRef.current = order;
  // Without a trial, an open pad or no game leaves the welcome or the pad, not a webview.
  const hasPanel = showTrial || (game !== undefined && !padOpen);

  // A trial that ends or changes target closes `game-0` so a later trial never
  // reuses the old page. Declared before the panel effect so a close is queued
  // before a new show.
  useEffect(() => {
    if (trialUrl.current !== null && trialUrl.current !== trialTarget) {
      trialUrl.current = null;
      closeGame(PICK_VIEW_ID).catch(console.error);
    }
  }, [trialTarget]);

  // Never awaited: the native webview loads on its own.
  // biome-ignore lint/correctness/useExhaustiveDependencies: `hasPanel` is not read, but the panel div exists exactly when it is true, so the effect must rerun when the pad opens (hide) or closes (show)
  useEffect(() => {
    if (!panelRef.current) {
      hideGames().catch(console.error);
      return;
    }
    if (trialTarget) {
      trialUrl.current = trialTarget;
      showGame(PICK_VIEW_ID, trialTarget, boundsOf(panelRef.current)).catch(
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
  }, [game, trialTarget, hasPanel, dispatch]);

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

  // A trial does not survive leaving the page: game-0 would keep a stale URL.
  useEffect(
    () => () => {
      trialUrl.current = null;
      hideGames().catch(console.error);
      closeGame(PICK_VIEW_ID).catch(console.error);
    },
    [],
  );

  const reloadCurrent = (blocking: boolean) => {
    const [id, url] =
      showTrial && trial ? [PICK_VIEW_ID, trial.url] : [game?.id, game?.url];
    if (id !== undefined && url)
      reloadGame(id, url, blocking).catch(console.error);
  };

  const addPick = () => {
    // With the pad open the trial returns to the pad, which holds no panel to select in.
    if (trial?.source === "pick" && !padOpen) pendingSelect.current = trial.url;
    add()
      .then((ran) => {
        if (!ran) pendingSelect.current = null;
      })
      .catch((error) => {
        pendingSelect.current = null;
        console.error(error);
      });
  };

  return {
    panelRef,
    showTrial,
    hasPanel,
    reloadCurrent,
    addPick,
  };
}
