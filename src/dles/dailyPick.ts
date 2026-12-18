import type { Game } from "../routine/types";
import type { Db } from "../storage/db";
import { addGame } from "../storage/gamesRepo";
import {
  addSkip,
  clearPick,
  getPick,
  listInfo,
  listSkips,
  markPickAdded,
  type StoredPick,
  saveInfo,
  savePick,
} from "../storage/pickRepo";
import {
  type CatalogGame,
  type GameInfo,
  gameUrlKey,
  type LovedGame,
  parseCatalog,
  parseGamePage,
  parseLovedGames,
} from "./catalog";
import { drawPick, synopsisTargets } from "./pick";
import { buildSearchSource, type SearchSource } from "./search";

export type DlesDeps = {
  db: Db;
  fetchCatalog(): Promise<string>;
  fetchGamePage(slug: string): Promise<string>;
  rng?: () => number;
};

export function createDailyPick(deps: DlesDeps) {
  const { db, fetchCatalog, fetchGamePage, rng } = deps;
  let catalogCache: { day: string; promise: Promise<string> } | null = null;
  const loading = new Map<string, Promise<StoredPick | null>>();

  // The pick and the pad parse the same home page, so one request serves both.
  // Concurrent callers share it and a success stays cached for the day. A
  // failure is dropped as soon as it settles, so the next call (Retry) asks
  // dles.gg again.
  function homeFor(day: string): Promise<string> {
    if (catalogCache?.day !== day) {
      const entry = { day, promise: fetchCatalog() };
      catalogCache = entry;
      entry.promise.catch(() => {
        if (catalogCache === entry) catalogCache = null;
      });
    }
    return catalogCache.promise;
  }

  function catalogFor(day: string): Promise<CatalogGame[] | null> {
    return homeFor(day)
      .then(parseCatalog)
      .catch(() => null);
  }

  // Days whose catalog loaded but left no game to draw: not a dles.gg failure.
  const exhausted = new Set<string>();

  // Game pages go through one queue for the whole instance, so no two page
  // requests to dles.gg run at once whatever the caller.
  let pageQueue: Promise<unknown> = Promise.resolve();
  function queuedPage(slug: string): Promise<string> {
    const run = pageQueue.then(() => fetchGamePage(slug));
    pageQueue = run.catch(() => undefined);
    return run;
  }

  // Null info on failure: the pick stays usable with its name only. Only the
  // fetch and parse are forgiven; a storage error must surface.
  async function fetchInfo(game: CatalogGame, day: string) {
    let info: GameInfo;
    try {
      info = parseGamePage(await queuedPage(game.slug));
    } catch {
      return null;
    }
    const key = gameUrlKey(game.url);
    if (key) await saveInfo(db, key, game.slug, info, day);
    return info;
  }

  async function draw(
    day: string,
    routine: Game[],
    catalog: CatalogGame[],
  ): Promise<StoredPick | null> {
    const game = drawPick(catalog, routine, await listSkips(db, day), rng);
    if (!game) {
      exhausted.add(day);
      await clearPick(db, day);
      return null;
    }
    exhausted.delete(day);
    const info: GameInfo = (await fetchInfo(game, day)) ?? {
      synopsis: null,
      category: null,
    };
    const pick: StoredPick = { ...game, ...info, day, status: "shown" };
    await savePick(db, pick);
    return pick;
  }

  async function drawForDay(day: string, routine: Game[]) {
    const stored = await getPick(db, day);
    if (stored) return stored;
    const catalog = await catalogFor(day);
    return catalog ? draw(day, routine, catalog) : null;
  }

  // A game page that failed is not requested again before the next launch (a
  // new instance), so leaving and re-entering the routine page never retries.
  const failedSlugs = new Set<string>();
  let fillChain: Promise<unknown> = Promise.resolve();
  async function fillMissing(
    routine: Game[],
    day: string,
  ): Promise<Map<string, GameInfo>> {
    const known = await listInfo(db);
    // The catalog is only needed to find a slug for a game we know nothing about.
    const missing = routine.some((game) => {
      const key = gameUrlKey(game.url);
      return key !== null && !known.has(key);
    });
    if (!missing) return known;
    const catalog = await catalogFor(day);
    if (!catalog) return known;
    const targets = synopsisTargets(routine, catalog, known).filter(
      (game) => !failedSlugs.has(game.slug),
    );
    if (targets.length === 0) return known;
    // One at a time: a page request per routine game must not burst on dles.gg.
    for (const game of targets) {
      if ((await fetchInfo(game, day)) === null) failedSlugs.add(game.slug);
    }
    return listInfo(db);
  }

  return {
    // True when the last draw of the day found nothing left to offer.
    isExhausted: (day: string) => exhausted.has(day),

    load(day: string, routine: Game[]): Promise<StoredPick | null> {
      const running = loading.get(day);
      if (running) return running;
      const promise = drawForDay(day, routine).finally(() =>
        loading.delete(day),
      );
      loading.set(day, promise);
      return promise;
    },

    lovedGames(day: string): Promise<LovedGame[] | null> {
      return homeFor(day)
        .then(parseLovedGames)
        .catch(() => null);
    },

    // Never rejects: a failed fetch gives the shipped list, flagged limited.
    searchSource(day: string): Promise<SearchSource> {
      return homeFor(day)
        .then((html) =>
          buildSearchSource(parseCatalog(html), parseLovedGames(html)),
        )
        .catch(() => buildSearchSource(null, null));
    },

    async another(day: string, routine: Game[]): Promise<StoredPick | null> {
      const current = await getPick(db, day);
      const catalog = await catalogFor(day);
      if (!catalog) return current;
      if (current) await addSkip(db, day, current.slug);
      return draw(day, routine, catalog);
    },

    async add(day: string): Promise<void> {
      const pick = await getPick(db, day);
      if (!pick || pick.status === "added") return;
      await addGame(db, pick.name, pick.url, day);
      await markPickAdded(db, day);
    },

    // Calls queue behind each other: one made while another runs waits for it,
    // then recomputes what is still missing, so no page is requested twice.
    fillSynopses(routine: Game[], day: string): Promise<Map<string, GameInfo>> {
      const run = fillChain.then(() => fillMissing(routine, day));
      fillChain = run.catch(() => undefined);
      return run;
    },
  };
}
