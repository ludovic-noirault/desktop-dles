import type { Game } from "../routine/types";
import { gameUrlKey, type LovedGame } from "./catalog";
import { STARTER_FALLBACK } from "./starterFallback";

export type Family = "known" | "unusual";
export type StarterGame = {
  name: string;
  url: string;
  description: string | null;
  categories: string[];
  loved: number | null;
  family: Family;
};
export type StarterSource = Record<Family, StarterGame[]>;

// Ranks 1 to 20 on dles.gg are the well known games, 21 to 120 the unusual ones.
export const FAMILY_SIZES = { known: 20, unusual: 100 } as const;
export const PAD_LAYOUT: Family[] = [
  "known",
  "known",
  "known",
  "unusual",
  "unusual",
];

// `loved` arrives sorted by rank; the order is not touched here.
export function sourceFromLoved(loved: LovedGame[]): StarterSource {
  const asGame = (game: LovedGame, family: Family): StarterGame => ({
    name: game.name,
    url: game.url,
    description: game.description,
    categories: game.categories,
    loved: game.loved,
    family,
  });
  const { known, unusual } = FAMILY_SIZES;
  return {
    known: loved.slice(0, known).map((g) => asGame(g, "known")),
    unusual: loved
      .slice(known, known + unusual)
      .map((g) => asGame(g, "unusual")),
  };
}

function eligible(
  games: StarterGame[],
  exclude: ReadonlySet<string>,
): StarterGame[] {
  return games.filter((game) => {
    const key = gameUrlKey(game.url);
    return key !== null && !exclude.has(key);
  });
}

function take(
  games: StarterGame[],
  exclude: Set<string>,
  rng: () => number,
): StarterGame | null {
  const options = eligible(games, exclude);
  if (options.length === 0) return null;
  const game = options[Math.floor(rng() * options.length)];
  const key = gameUrlKey(game.url);
  if (key) exclude.add(key);
  return game;
}

export function drawPad(
  source: StarterSource,
  exclude: ReadonlySet<string>,
  rng: () => number = Math.random,
): StarterGame[] {
  const used = new Set(exclude);
  const pad: StarterGame[] = [];
  for (const slot of PAD_LAYOUT) {
    const other: Family = slot === "known" ? "unusual" : "known";
    const game =
      take(source[slot], used, rng) ??
      take(STARTER_FALLBACK[slot], used, rng) ??
      take(STARTER_FALLBACK[other], used, rng);
    if (game) pad.push(game);
  }
  return pad;
}

export function swapGame(
  source: StarterSource,
  family: Family,
  exclude: ReadonlySet<string>,
  rng: () => number = Math.random,
): StarterGame | null {
  return take(source[family], new Set(exclude), rng);
}

export function isAdded(page: StarterGame, routine: Game[]): boolean {
  const key = gameUrlKey(page.url);
  return key !== null && routine.some((g) => gameUrlKey(g.url) === key);
}
