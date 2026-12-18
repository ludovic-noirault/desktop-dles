import type { Game } from "../routine/types";
import { type CatalogGame, gameUrlKey, type LovedGame } from "./catalog";
import { STARTER_FALLBACK } from "./starterFallback";

export const SEARCH_LIMIT = 8;

export type SearchGame = {
  name: string;
  url: string;
  category: string | null;
  loved: number;
};
// `limited` is true when only the shipped list was available.
export type SearchSource = { games: SearchGame[]; limited: boolean };
export type Suggestion = SearchGame & { key: string; inRoutine: boolean };

export function buildSearchSource(
  catalog: CatalogGame[] | null,
  loved: LovedGame[] | null,
): SearchSource {
  if (catalog === null || catalog.length === 0) {
    const shipped = [...STARTER_FALLBACK.known, ...STARTER_FALLBACK.unusual];
    return {
      limited: true,
      games: shipped.map((g) => ({
        name: g.name,
        url: g.url,
        category: g.categories[0] ?? null,
        loved: 0,
      })),
    };
  }
  // The catalog and the home page list the same game under slightly different
  // URLs, so they are joined on the normalised key.
  const byKey = new Map<string, LovedGame>();
  for (const g of loved ?? []) {
    const key = gameUrlKey(g.url);
    if (key !== null) byKey.set(key, g);
  }
  return {
    limited: false,
    games: catalog.map((g) => {
      const extra = byKey.get(gameUrlKey(g.url) ?? "");
      return {
        name: g.name,
        url: g.url,
        category: extra?.categories[0] ?? null,
        loved: extra?.loved ?? 0,
      };
    }),
  };
}

const fold = (s: string) =>
  s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

// 0 prefix, 1 word start, 2 contains, null no match. Plain string methods, so
// characters like "(" or "\" never reach a RegExp.
function rank(name: string, query: string): number | null {
  if (name.startsWith(query)) return 0;
  for (let i = name.indexOf(query, 1); i > 0; i = name.indexOf(query, i + 1)) {
    if (!/[\p{L}\p{N}]/u.test(name[i - 1])) return 1;
  }
  return name.includes(query) ? 2 : null;
}

export function searchGames(
  query: string,
  source: SearchGame[],
  routine: Game[],
  limit: number = SEARCH_LIMIT,
): Suggestion[] {
  const q = fold(query.trim());
  if (q === "") return [];
  const inRoutine = new Set<string>();
  for (const g of routine) {
    const key = gameUrlKey(g.url);
    if (key !== null) inRoutine.add(key);
  }
  const ranked: { suggestion: Suggestion; rank: number }[] = [];
  for (const game of source) {
    const key = gameUrlKey(game.url);
    if (key === null) continue;
    const r = rank(fold(game.name), q);
    if (r === null) continue;
    ranked.push({
      rank: r,
      suggestion: { ...game, key, inRoutine: inRoutine.has(key) },
    });
  }
  ranked.sort(
    (a, b) =>
      a.rank - b.rank ||
      b.suggestion.loved - a.suggestion.loved ||
      a.suggestion.name.localeCompare(b.suggestion.name),
  );
  return ranked.slice(0, limit).map((r) => r.suggestion);
}
