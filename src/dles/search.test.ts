import { describe, expect, it } from "vitest";
import type { Game } from "../routine/types";
import type { CatalogGame, LovedGame } from "./catalog";
import {
  buildSearchSource,
  SEARCH_LIMIT,
  type SearchGame,
  searchGames,
} from "./search";
import { STARTER_FALLBACK } from "./starterFallback";

const game = (name: string, loved = 0, url?: string): SearchGame => ({
  name,
  url: url ?? `https://${name.replace(/\W+/g, "-").toLowerCase()}.example.com/`,
  category: null,
  loved,
});
const names = (list: { name: string }[]) => list.map((g) => g.name);

describe("buildSearchSource", () => {
  it("joins category and loved count on gameUrlKey", () => {
    const catalog: CatalogGame[] = [
      {
        slug: "wordle",
        name: "Wordle",
        url: "https://www.nytimes.com/games/wordle/index.html",
      },
    ];
    const loved: LovedGame[] = [
      {
        slug: "wordle",
        name: "Wordle",
        url: "https://nytimes.com/games/wordle",
        description: null,
        categories: ["Logic", "Words"],
        loved: 259,
      },
    ];
    const source = buildSearchSource(catalog, loved);
    expect(source.limited).toBe(false);
    expect(source.games).toEqual([
      {
        name: "Wordle",
        url: "https://www.nytimes.com/games/wordle/index.html",
        category: "Logic",
        loved: 259,
      },
    ]);
  });

  it("keeps a catalog game missing from the loved list", () => {
    const catalog: CatalogGame[] = [
      { slug: "x", name: "Obscure", url: "https://obscure.example.com/" },
    ];
    expect(buildSearchSource(catalog, []).games[0]).toMatchObject({
      name: "Obscure",
      category: null,
      loved: 0,
    });
    expect(buildSearchSource(catalog, null).games[0]).toMatchObject({
      category: null,
      loved: 0,
    });
  });

  it.each([null, []])(
    "falls back to the shipped list when the catalog is %j",
    (catalog) => {
      const source = buildSearchSource(catalog, null);
      expect(source.limited).toBe(true);
      expect(source.games).toHaveLength(
        STARTER_FALLBACK.known.length + STARTER_FALLBACK.unusual.length,
      );
      for (const g of source.games) expect(g.loved).toBe(0);
      const wordle = source.games.find((g) => g.name === "Wordle");
      expect(wordle?.category).toBe("Logic");
    },
  );
});

describe("searchGames", () => {
  it("returns nothing for an empty or blank query", () => {
    const source = [game("Wordle")];
    expect(searchGames("", source, [])).toEqual([]);
    expect(searchGames("   ", source, [])).toEqual([]);
  });

  it("ranks prefix, then word start, then contains", () => {
    const source = ["Crossword", "Wordle", "Daily Word", "Swords"].map((n) =>
      game(n),
    );
    expect(names(searchGames("word", source, []))).toEqual([
      "Wordle",
      "Daily Word",
      "Crossword",
      "Swords",
    ]);
  });

  it("breaks ties by loved count, then name", () => {
    const source = [game("Worldle", 10), game("Wordle", 300)];
    expect(names(searchGames("wor", source, []))).toEqual([
      "Wordle",
      "Worldle",
    ]);
    const equal = [game("Worldle", 5), game("Wordle", 5)];
    expect(names(searchGames("wor", equal, []))).toEqual(["Wordle", "Worldle"]);
  });

  it("ignores case and accents", () => {
    const source = [game("Pokédoku")];
    expect(searchGames("POKEDO", source, [])).toHaveLength(1);
    expect(searchGames("pokédo", source, [])).toHaveLength(1);
  });

  it("caps at SEARCH_LIMIT", () => {
    const source = Array.from({ length: 12 }, (_, i) => game(`Game ${i + 1}`));
    expect(SEARCH_LIMIT).toBe(8);
    expect(searchGames("game", source, [])).toHaveLength(8);
    expect(searchGames("game", source, [], 3)).toHaveLength(3);
  });

  it("matches regex characters literally", () => {
    const source = [game("C++ Quiz")];
    expect(searchGames("c++", source, [])).toHaveLength(1);
    expect(searchGames("(", source, [])).toEqual([]);
    expect(searchGames("\\", source, [])).toEqual([]);
  });

  it("marks games already in the routine by gameUrlKey", () => {
    const source = [game("Globle", 0, "https://www.globle-game.com/game")];
    const routine: Game[] = [
      {
        id: 1,
        name: "Globle",
        url: "https://globle-game.com/game/",
        position: 0,
      },
      { id: 2, name: "Broken", url: "not a url", position: 1 },
    ];
    expect(searchGames("glo", source, routine)[0].inRoutine).toBe(true);
    expect(searchGames("glo", source, [routine[1]])[0].inRoutine).toBe(false);
  });

  it("keeps two games with the same name apart", () => {
    const source = [
      game("Wordle", 0, "https://a.example.com/wordle"),
      game("Wordle", 0, "https://b.example.com/wordle"),
    ];
    const result = searchGames("wordle", source, []);
    expect(result).toHaveLength(2);
    expect(result[0].key).not.toBe(result[1].key);
  });
});
