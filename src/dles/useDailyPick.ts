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
import { pickLoadReducer } from "./pickLoad";

// One instance per app session: it owns the per-day catalog cache and the
// page request queue. Lazy because the database opens asynchronously.
let instance: Promise<ReturnType<typeof createDailyPick>> | null = null;
function dailyPick() {
  instance ??= getDb().then((db) =>
    createDailyPick({
      db,
      fetchCatalog: fetchCatalogHtml,
      fetchGamePage: fetchGamePageHtml,
    }),
  );
  return instance;
}

export function useDailyPick() {
  const { state, games, refresh } = useRoutine();
  const day = state.day;
  const [stored, setStored] = useState<StoredPick | null>(null);
  const [info, setInfo] = useState<ReadonlyMap<string, GameInfo>>(new Map());
  const [busy, setBusy] = useState(false);
  // Read at call time so a change of routine does not redraw the pick.
  const gamesRef = useRef(games);
  gamesRef.current = games;
  const dayRef = useRef(day);
  dayRef.current = day;
  // Set synchronously before any await so two clicks in one frame run once.
  const busyRef = useRef(false);
  const [load, loadEvent] = useReducer(pickLoadReducer, {
    busy: false,
    failed: false,
  });
  // The catalog answered but offers nothing new: neither a pick nor a failure.
  const [exhausted, setExhausted] = useState(false);
  // Bumped by retry: the load effect reruns for the same day.
  const [attempt, setAttempt] = useState(0);

  // biome-ignore lint/correctness/useExhaustiveDependencies: `attempt` only reruns the load (Retry)
  useEffect(() => {
    // Yesterday's pick must not show while today's loads.
    setStored(null);
    let cancelled = false;
    loadEvent("start");
    (async () => {
      const api = await dailyPick();
      const loaded = await api.load(day, gamesRef.current);
      if (cancelled) return;
      // A null pick is a failure unless the catalog had nothing left to draw.
      const empty = !loaded && api.isExhausted(day);
      loadEvent(loaded || empty ? "loaded" : "error");
      setExhausted(empty);
      setStored(loaded);
      setInfo((prev) => withPickInfo(prev, loaded));
      const filled = await api.fillSynopses(gamesRef.current, day);
      if (!cancelled) {
        setInfo((prev) => withPickInfo(new Map([...prev, ...filled]), loaded));
      }
    })().catch((error) => {
      console.error(error);
      if (!cancelled) loadEvent("error");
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
        setStored(next);
        setExhausted(next === null && api.isExhausted(startDay));
        setInfo((prev) => withPickInfo(prev, next));
      }),
    [run],
  );

  const pick = useMemo(
    () => visiblePick(stored?.day === day ? stored : null, games),
    [stored, day, games],
  );
  const retry = useCallback(() => setAttempt((n) => n + 1), []);
  return {
    pick,
    info,
    busy,
    failed: load.failed,
    loading: load.busy,
    exhausted,
    add,
    another,
    retry,
  };
}
