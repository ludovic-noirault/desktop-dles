import { invoke } from "@tauri-apps/api/core";

export type PanelBounds = {
  x: number;
  y: number;
  width: number;
  height: number;
  // `window.innerHeight` when measured.
  viewportHeight: number;
};

// View id of the pick being tried. SQLite AUTOINCREMENT ids start at 1, so
// `game-0` never collides with a routine game.
export const PICK_VIEW_ID = 0;

// The Rust commands run on a multi-thread runtime and their mutex is not FIFO,
// so each invoke starts only after the previous one settled.
let queue: Promise<unknown> = Promise.resolve();
const ordered = <T>(run: () => Promise<T>): Promise<T> => {
  const next = queue.then(run);
  queue = next.catch(() => {});
  return next;
};

export const showGame = (
  id: number,
  url: string,
  bounds: PanelBounds,
): Promise<void> => ordered(() => invoke("show_game", { id, url, bounds }));

export const setGameBounds = (bounds: PanelBounds): Promise<void> =>
  ordered(() => invoke("set_game_bounds", { bounds }));

export const hideGames = (): Promise<void> =>
  ordered(() => invoke("hide_games"));

export const reloadGame = (
  id: number,
  url: string,
  blocking: boolean,
): Promise<void> => ordered(() => invoke("reload_game", { id, url, blocking }));

export const closeGame = (id: number): Promise<void> =>
  ordered(() => invoke("close_game", { id }));
