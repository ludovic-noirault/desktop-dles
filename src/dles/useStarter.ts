import { useCallback, useEffect, useReducer, useRef, useState } from "react";
import { getDb, useRoutine } from "../app/RoutineProvider";
import type { Game } from "../routine/types";
import { addGame, removeGame } from "../storage/gamesRepo";
import { getStarter, setStarterDone } from "../storage/starterRepo";
import { gameUrlKey } from "./catalog";
import { drawPad, type StarterSource, swapGame } from "./starter";
import {
  canAdd,
  gameToUndo,
  loadSource,
  type PadAction,
  type PadState,
  padReducer,
} from "./starterPad";
import { dailyPick } from "./useDailyPick";

type HookAction = PadAction | { type: "reset" };

function reducer(state: PadState, action: HookAction): PadState {
  return action.type === "reset"
    ? { status: "loading" }
    : padReducer(state, action);
}

function keysOf(routine: Game[], pickUrl: string | null): Set<string> {
  const keys = new Set(routine.flatMap((g) => gameUrlKey(g.url) ?? []));
  const pickKey = pickUrl ? gameUrlKey(pickUrl) : null;
  if (pickKey) keys.add(pickKey);
  return keys;
}

export function useStarter(routine: Game[], pickUrl: string | null) {
  const { state: routineState, refresh } = useRoutine();
  const day = routineState.day;
  const [open, setOpen] = useState(false);
  // Bumped by reopen: the load effect reruns for a fresh pad.
  const [session, setSession] = useState(0);
  const [state, dispatch] = useReducer(reducer, { status: "loading" });
  const [busy, setBusy] = useState(false);
  // Set synchronously before any await so two clicks in one frame run once.
  const busyRef = useRef(false);
  // "Another one" draws from the source the pad was drawn from.
  const sourceRef = useRef<StarterSource | null>(null);
  const routineRef = useRef(routine);
  routineRef.current = routine;
  const pickRef = useRef(pickUrl);
  pickRef.current = pickUrl;
  const dayRef = useRef(day);
  dayRef.current = day;
  const stateRef = useRef(state);
  stateRef.current = state;

  useEffect(() => {
    let cancelled = false;
    getDb()
      .then(getStarter)
      .then((starter) => {
        if (!cancelled && starter === "due") setOpen(true);
      })
      .catch(console.error);
    return () => {
      cancelled = true;
    };
  }, []);

  // biome-ignore lint/correctness/useExhaustiveDependencies: `session` only reruns the load (reopen)
  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    (async () => {
      const api = await dailyPick();
      const { source, fromDles } = await loadSource(() =>
        api.lovedGames(dayRef.current),
      );
      if (cancelled) return;
      sourceRef.current = source;
      const pages = drawPad(
        source,
        keysOf(routineRef.current, pickRef.current),
      );
      dispatch({ type: "loaded", pages, fromDles });
    })().catch(console.error);
    return () => {
      cancelled = true;
    };
  }, [open, session]);

  const write = useCallback(
    async (
      action: (
        db: Awaited<ReturnType<typeof getDb>>,
        today: string,
      ) => Promise<void>,
    ) => {
      if (busyRef.current) return false;
      busyRef.current = true;
      setBusy(true);
      try {
        await action(await getDb(), dayRef.current);
        await refresh();
        return true;
      } finally {
        busyRef.current = false;
        setBusy(false);
      }
    },
    [refresh],
  );

  const add = useCallback(
    async (index: number) => {
      const current = stateRef.current;
      if (current.status !== "ready") return;
      const page = current.pages[index];
      if (!page || !canAdd(page, routineRef.current, busyRef.current)) return;
      const ran = await write((db, today) =>
        addGame(db, page.name, page.url, today).then(() => undefined),
      );
      if (ran) dispatch({ type: "next" });
    },
    [write],
  );

  const undo = useCallback(
    async (index: number) => {
      const current = stateRef.current;
      if (current.status !== "ready") return;
      const page = current.pages[index];
      const game = page && gameToUndo(page, routineRef.current);
      if (!game) return;
      await write((db, today) => removeGame(db, game.id, today));
    },
    [write],
  );

  const another = useCallback((index: number) => {
    const current = stateRef.current;
    const source = sourceRef.current;
    if (current.status !== "ready" || !source) return;
    const page = current.pages[index];
    if (!page) return;
    const exclude = keysOf(routineRef.current, pickRef.current);
    for (const key of current.shown) exclude.add(key);
    const game = swapGame(source, page.family, exclude);
    if (game) dispatch({ type: "swapped", index, game });
  }, []);

  const next = useCallback(() => dispatch({ type: "next" }), []);
  const goto = useCallback(
    (index: number) => dispatch({ type: "goto", index }),
    [],
  );

  const finish = useCallback(async () => {
    await setStarterDone(await getDb());
    setOpen(false);
  }, []);

  const reopen = useCallback(() => {
    dispatch({ type: "reset" });
    setSession((n) => n + 1);
    setOpen(true);
  }, []);

  return { open, state, busy, add, undo, next, goto, another, finish, reopen };
}
