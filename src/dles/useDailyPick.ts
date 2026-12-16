import {
  useCallback,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
} from "react";
import { getDb, useRoutine } from "../app/RoutineProvider";
import type { StoredPick } from "../storage/pickRepo";
import type { GameInfo } from "./catalog";
import { fetchCatalogHtml, fetchGamePageHtml } from "./client";
import { createDailyPick } from "./dailyPick";
import { visiblePick, withPickInfo } from "./pick";
import {
  type PickLoadEvent,
  pickLoadReducer,
  pickLoadView,
  startingPickLoad,
} from "./pickLoad";

// One instance per app session: it owns the per-day catalog cache and the
// page request queue. Lazy because the database opens asynchronously.
let instance: Promise<ReturnType<typeof createDailyPick>> | null = null;
export function dailyPick() {
  instance ??= getDb().then((db) =>
    createDailyPick({
      db,
      fetchCatalog: fetchCatalogHtml,
      fetchGamePage: fetchGamePageHtml,
    }),
  );
  return instance;
}

// A null pick is a failure unless the catalog had nothing left to draw.
function outcomeOf(
  day: string,
  pick: StoredPick | null,
  exhausted: boolean,
): PickLoadEvent {
  if (pick) return { type: "picked", day, pick };
  return exhausted ? { type: "exhausted", day } : { type: "failed", day };
}

export function useDailyPick() {
  const { state, games, refresh } = useRoutine();
  const day = state.day;
  const [info, setInfo] = useState<ReadonlyMap<string, GameInfo>>(new Map());
  const [busy, setBusy] = useState(false);
  // Read at call time so a change of routine does not redraw the pick.
  const gamesRef = useRef(games);
  gamesRef.current = games;
  const dayRef = useRef(day);
  dayRef.current = day;
  // Set synchronously before any await so two clicks in one frame run once.
  const busyRef = useRef(false);
  const [load, loadEvent] = useReducer(pickLoadReducer, day, startingPickLoad);
  // Bumped by retry: the load effect reruns for the same day.
  const [attempt, setAttempt] = useState(0);

  // biome-ignore lint/correctness/useExhaustiveDependencies: `attempt` only reruns the load (Retry)
  useEffect(() => {
    let cancelled = false;
    // A new day resets the state, so yesterday's outcome never shows on today.
    loadEvent({ type: "start", day });
    (async () => {
      const api = await dailyPick();
      const loaded = await api.load(day, gamesRef.current);
      if (cancelled) return;
      loadEvent(outcomeOf(day, loaded, api.isExhausted(day)));
      setInfo((prev) => withPickInfo(prev, loaded));
      const filled = await api.fillSynopses(gamesRef.current, day);
      if (!cancelled) {
        setInfo((prev) => withPickInfo(new Map([...prev, ...filled]), loaded));
      }
    })().catch((error) => {
      console.error(error);
      if (!cancelled) loadEvent({ type: "failed", day });
    });
    return () => {
      cancelled = true;
    };
  }, [day, attempt]);

  // Runs one card action; both share the guard and the busy flag. Resolves to
  // whether the action ran (false when another one was already running).
  const run = useCallback(async (action: (day: string) => Promise<void>) => {
    if (busyRef.current) return false;
    busyRef.current = true;
    setBusy(true);
    try {
      await action(dayRef.current);
      return true;
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }, []);

  const add = useCallback(
    () =>
      run(async (startDay) => {
        const api = await dailyPick();
        await api.add(startDay);
        await refresh();
      }),
    [run, refresh],
  );

  const another = useCallback(
    () =>
      run(async (startDay) => {
        const api = await dailyPick();
        const next = await api.another(startDay, gamesRef.current);
        // The day changed meanwhile: that result belongs to a past day.
        if (dayRef.current !== startDay) return;
        loadEvent(outcomeOf(startDay, next, api.isExhausted(startDay)));
        setInfo((prev) => withPickInfo(prev, next));
      }),
    [run],
  );

  const view = pickLoadView(load, day);
  const pick = useMemo(() => visiblePick(view.pick, games), [view.pick, games]);
  const retry = useCallback(() => setAttempt((n) => n + 1), []);
  return {
    pick,
    info,
    busy,
    failed: view.failed,
    loading: view.loading,
    exhausted: view.exhausted,
    add,
    another,
    retry,
  };
}
