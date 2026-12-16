import type { Game } from "../routine/types";
import { gameUrlKey, type LovedGame } from "./catalog";
import {
  isAdded,
  type StarterGame,
  type StarterSource,
  sourceFromLoved,
} from "./starter";
import { STARTER_FALLBACK } from "./starterFallback";

export type PadState =
  | { status: "loading" }
  | {
      status: "ready";
      pages: StarterGame[];
      // `pages.length` is the last page, the one after the games.
      current: number;
      // Keys of every game drawn in this pad, swapped out ones included.
      shown: ReadonlySet<string>;
      fromDles: boolean;
    };

export type PadAction =
  | { type: "loaded"; pages: StarterGame[]; fromDles: boolean }
  | { type: "goto"; index: number }
  | { type: "next" }
  | { type: "swapped"; index: number; game: StarterGame };

function keysOf(games: StarterGame[]): string[] {
  return games.flatMap((game) => gameUrlKey(game.url) ?? []);
}

export function padReducer(state: PadState, action: PadAction): PadState {
  if (action.type === "loaded") {
    // A second load (StrictMode) never replaces pages the user already sees.
    if (state.status === "ready") return state;
    return {
      status: "ready",
      pages: action.pages,
      current: 0,
      shown: new Set(keysOf(action.pages)),
      fromDles: action.fromDles,
    };
  }
  if (state.status !== "ready") return state;
  switch (action.type) {
    case "goto":
      return { ...state, current: action.index };
    case "next":
      return {
        ...state,
        current: Math.min(state.current + 1, state.pages.length),
      };
    case "swapped": {
      const pages = state.pages.map((page, i) =>
        i === action.index ? action.game : page,
      );
      return {
        ...state,
        pages,
        shown: new Set([...state.shown, ...keysOf([action.game])]),
      };
    }
    default:
      throw new Error("Unknown pad action");
  }
}

export function canAdd(
  page: StarterGame,
  routine: Game[],
  busy: boolean,
): boolean {
  return !busy && !isAdded(page, routine);
}

export function gameToUndo(page: StarterGame, routine: Game[]): Game | null {
  const key = gameUrlKey(page.url);
  if (key === null) return null;
  return routine.find((game) => gameUrlKey(game.url) === key) ?? null;
}

export async function loadSource(
  lovedGames: () => Promise<LovedGame[] | null>,
  timeoutMs = 3000,
): Promise<{ source: StarterSource; fromDles: boolean }> {
  const fallback = { source: STARTER_FALLBACK, fromDles: false };
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<null>((resolve) => {
    timer = setTimeout(() => resolve(null), timeoutMs);
  });
  try {
    const loved = await Promise.race([lovedGames().catch(() => null), timeout]);
    if (!loved || loved.length === 0) return fallback;
    return { source: sourceFromLoved(loved), fromDles: true };
  } finally {
    clearTimeout(timer);
  }
}
