import {
  createContext,
  type Dispatch,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
} from "react";
import { dayKey, msUntilNextMidnight } from "../routine/day";
import { initRoutine, routineReducer, toggleAnswer } from "../routine/routine";
import {
  dayStreak as computeDayStreak,
  endedStreak as computeEndedStreak,
  gameStreak,
  statusesOn,
} from "../routine/streaks";
import type {
  DayRow,
  DayStatus,
  Game,
  GameLifetime,
  RoutineAction,
  RoutineState,
} from "../routine/types";
import {
  clearDayStatus,
  listDayRows,
  listLifetimes,
  setDayStatus,
} from "../storage/dayRepo";
import { type Db, openDb } from "../storage/db";
import {
  getShuffle,
  getSidebarWidth,
  getThemeChoice,
  listGames,
  setSidebarWidth,
} from "../storage/gamesRepo";
import { strings } from "../strings";
import { DEFAULT_SIDEBAR_WIDTH } from "./sidebarWidth";
import { applyTheme } from "./theme";

// A second openDb() opens a new pool on which the plugin skips migrations.
let dbPromise: Promise<Db> | undefined;
export const getDb = (): Promise<Db> => {
  if (!dbPromise) {
    const opening = openDb();
    dbPromise = opening;
    // A rejected open must not stay cached, or Retry would get the same rejection.
    opening.catch(() => {
      if (dbPromise === opening) dbPromise = undefined;
    });
  }
  return dbPromise;
};

const loadAll = async (db: Db) => {
  const [games, shuffle, rows, lifetimes, storedWidth] = await Promise.all([
    listGames(db),
    getShuffle(db),
    listDayRows(db),
    listLifetimes(db),
    getSidebarWidth(db),
  ]);
  // A corrupt stored value reads back as NaN: fall back to the default.
  const sidebarWidth =
    storedWidth !== null && Number.isFinite(storedWidth)
      ? storedWidth
      : DEFAULT_SIDEBAR_WIDTH;
  return { games, shuffle, rows, lifetimes, sidebarWidth };
};

type Loaded = {
  games: Game[];
  shuffle: boolean;
  rows: DayRow[];
  lifetimes: GameLifetime[];
  sidebarWidth: number;
  initial: RoutineState;
};

type RoutineContextValue = {
  state: RoutineState;
  games: Game[];
  shuffle: boolean;
  dispatch: Dispatch<RoutineAction>;
  refresh(): Promise<void>;
  answer(clicked: DayStatus): Promise<void>;
  busy: boolean;
  gameStreaks: ReadonlyMap<number, number>;
  dayStreak: number;
  endedStreak: number;
  sidebarWidth: number;
  saveSidebarWidth(width: number): Promise<void>;
};

const RoutineContext = createContext<RoutineContextValue | null>(null);

export function useRoutine(): RoutineContextValue {
  const value = useContext(RoutineContext);
  if (!value) throw new Error("useRoutine outside RoutineProvider");
  return value;
}

export function RoutineProvider({ children }: { children: ReactNode }) {
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  // biome-ignore lint/correctness/useExhaustiveDependencies: attempt reruns the load on Retry
  useEffect(() => {
    // A superseded attempt is ignored, so a stale result never wins.
    let cancelled = false;
    (async () => {
      const db = await getDb();
      const { games, shuffle, rows, lifetimes, sidebarWidth } =
        await loadAll(db);
      // A failed theme call leaves the window on the system theme; it must not stop the app.
      getThemeChoice(db).then(applyTheme).catch(console.error);
      // StrictMode runs this twice; the cancelled run must not shuffle again.
      if (!cancelled) {
        const today = dayKey(new Date());
        setLoaded({
          games,
          shuffle,
          rows,
          lifetimes,
          sidebarWidth,
          initial: initRoutine(games, shuffle, today, statusesOn(rows, today)),
        });
      }
    })().catch((err) => {
      console.error(err);
      if (!cancelled) setFailed(true);
    });
    return () => {
      cancelled = true;
    };
  }, [attempt]);

  if (failed)
    return (
      <div className="splash" role="alert">
        <div className="splash-page">
          <p>{strings.loadError}</p>
          <div className="actions">
            <button
              type="button"
              className="primary"
              onClick={() => {
                setFailed(false);
                setAttempt((n) => n + 1);
              }}
            >
              {strings.loadRetry}
            </button>
          </div>
        </div>
      </div>
    );
  if (!loaded) return null;
  return <Loaded loaded={loaded}>{children}</Loaded>;
}

function Loaded({ loaded, children }: { loaded: Loaded; children: ReactNode }) {
  const [state, dispatch] = useReducer(routineReducer, loaded.initial);
  const [games, setGames] = useState(loaded.games);
  const [shuffle, setShuffle] = useState(loaded.shuffle);
  const [rows, setRows] = useState(loaded.rows);
  const [lifetimes, setLifetimes] = useState(loaded.lifetimes);
  const [busy, setBusy] = useState(false);
  const [sidebarWidth, setSidebarWidthState] = useState(loaded.sidebarWidth);

  // Refs let async callbacks and listeners read the latest state, not a stale closure.
  const stateRef = useRef(state);
  stateRef.current = state;
  // Set synchronously before any await so two clicks in one frame write once.
  const busyRef = useRef(false);

  const refresh = useCallback(async () => {
    const db = await getDb();
    const next = await loadAll(db);
    setGames(next.games);
    setShuffle(next.shuffle);
    setRows(next.rows);
    setLifetimes(next.lifetimes);
    // `sync` gets the launch value; the `shuffle` state mirrors the DB for the checkbox.
    // Statuses come from the database: a game restored by Undo must keep today's answer.
    dispatch({
      type: "sync",
      games: next.games,
      shuffle: loaded.shuffle,
      statuses: statusesOn(next.rows, stateRef.current.day),
    });
  }, [loaded.shuffle]);

  const answer = useCallback(async (clicked: DayStatus) => {
    if (busyRef.current) return;
    busyRef.current = true;
    setBusy(true);
    try {
      const current = stateRef.current;
      const game = current.order[current.current];
      if (!game) return;
      const today = dayKey(new Date());
      // After midnight the loaded statuses belong to the previous day.
      const previous =
        today === current.day ? current.statuses.get(game.id) : undefined;
      const next = toggleAnswer(previous, clicked);
      const db = await getDb();
      if (next) await setDayStatus(db, game.id, today, next);
      else await clearDayStatus(db, game.id, today);
      const nextRows = await listDayRows(db);
      setRows(nextRows);
      const latest = stateRef.current;
      // A day change or a click on another game during the write: resync
      // statuses only, so the answer never lands on the wrong game.
      if (
        today !== latest.day ||
        latest.order[latest.current]?.id !== game.id
      ) {
        dispatch({
          type: "day",
          day: today,
          statuses: statusesOn(nextRows, today),
        });
      } else {
        dispatch({ type: "answer", status: next });
      }
    } catch (err) {
      console.error(err);
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }, []);

  const saveSidebarWidth = useCallback(async (width: number) => {
    setSidebarWidthState(width);
    await setSidebarWidth(await getDb(), width);
  }, []);

  const reloadDay = useCallback(async () => {
    const today = dayKey(new Date());
    if (today === stateRef.current.day) return;
    try {
      const nextRows = await listDayRows(await getDb());
      setRows(nextRows);
      dispatch({
        type: "day",
        day: today,
        statuses: statusesOn(nextRows, today),
      });
    } catch (err) {
      console.error(err);
    }
  }, []);

  // Re-armed whenever the day changes; the focus listener covers a sleeping machine.
  // biome-ignore lint/correctness/useExhaustiveDependencies: state.day is the re-arm trigger
  useEffect(() => {
    const timer = setTimeout(reloadDay, msUntilNextMidnight(new Date()) + 1000);
    return () => clearTimeout(timer);
  }, [state.day, reloadDay]);

  useEffect(() => {
    window.addEventListener("focus", reloadDay);
    return () => window.removeEventListener("focus", reloadDay);
  }, [reloadDay]);

  const gameStreaks = useMemo(
    () =>
      new Map(
        state.order.map((g) => [g.id, gameStreak(g.id, rows, state.day)]),
      ),
    [state.order, rows, state.day],
  );
  const dayStreak = useMemo(
    () => computeDayStreak(lifetimes, rows, state.day),
    [lifetimes, rows, state.day],
  );
  const endedStreak = useMemo(
    () => computeEndedStreak(lifetimes, rows, state.day),
    [lifetimes, rows, state.day],
  );

  return (
    <RoutineContext.Provider
      value={{
        state,
        games,
        shuffle,
        dispatch,
        refresh,
        answer,
        busy,
        gameStreaks,
        dayStreak,
        endedStreak,
        sidebarWidth,
        saveSidebarWidth,
      }}
    >
      {children}
    </RoutineContext.Provider>
  );
}
