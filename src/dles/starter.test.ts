import { describe, expect, it } from "vitest";
import { isValidGameUrl } from "../routine/routine";
import type { Game } from "../routine/types";
import { gameUrlKey, type LovedGame } from "./catalog";
import {
  drawPad,
  isAdded,
  PAD_LAYOUT,
  type StarterGame,
  type StarterSource,
  sourceFromLoved,
  swapGame,
} from "./starter";
import { STARTER_FALLBACK } from "./starterFallback";

function loved(count: number): LovedGame[] {
  return Array.from({ length: count }, (_, i) => ({
    slug: `game-${i + 1}`,
    name: `Game ${i + 1}`,
    url: `https://game${i + 1}.example.com/`,
    description: `About ${i + 1}`,
    categories: ["Logic"],
    loved: 1000 - i,
  }));
}

function family(
  prefix: string,
  count: number,
  kind: StarterGame["family"],
): StarterGame[] {
  return Array.from({ length: count }, (_, i) => ({
    name: `${prefix} ${i}`,
    url: `https://${prefix}${i}.example.com/`,
    description: null,
    categories: [],
    loved: 10,
    family: kind,
  }));
}

const source: StarterSource = {
  known: family("known", 6, "known"),
  unusual: family("unusual", 6, "unusual"),
};

// A deterministic rng cycling through fixed values.
function seeded(values: number[]): () => number {
  let i = 0;
  return () => values[i++ % values.length];
}

function keys(pad: StarterGame[]): string[] {
  return pad.map((g) => gameUrlKey(g.url) ?? "");
}

describe("sourceFromLoved", () => {
  it("splits the top 20 from ranks 21 to 120", () => {
    const result = sourceFromLoved(loved(130));
    expect(result.known).toHaveLength(20);
    expect(result.unusual).toHaveLength(100);
    expect(result.known[0].name).toBe("Game 1");
    expect(result.unusual[0].name).toBe("Game 21");
    expect(result.unusual[99].name).toBe("Game 120");
    expect(result.known.every((g) => g.family === "known")).toBe(true);
    expect(result.unusual.every((g) => g.family === "unusual")).toBe(true);
    expect(result.known[0].loved).toBe(1000);
  });
});

describe("drawPad", () => {
  it("lays out three known then two unusual", () => {
    const pad = drawPad(source, new Set());
    expect(pad.map((g) => g.family)).toEqual(PAD_LAYOUT);
  });

  it("skips excluded keys and never repeats a game", () => {
    const exclude = new Set(keys(source.known.slice(0, 3)));
    const pad = drawPad(source, exclude, seeded([0, 0.5, 0.99]));
    const padKeys = keys(pad);
    expect(new Set(padKeys).size).toBe(5);
    for (const key of padKeys) expect(exclude.has(key)).toBe(false);
  });

  it("a short loved list is topped up from the shipped list", () => {
    const pad = drawPad(sourceFromLoved(loved(3)), new Set());
    expect(pad).toHaveLength(5);
    expect(new Set(keys(pad)).size).toBe(5);
    expect(pad.filter((g) => g.loved === null)).toHaveLength(2);
    expect(pad.map((g) => g.family)).toEqual(PAD_LAYOUT);
  });
});

describe("swapGame", () => {
  it("stays in its family and returns null when the family is exhausted", () => {
    const exclude = new Set(keys(source.unusual.slice(0, 5)));
    const swap = swapGame(source, "unusual", exclude);
    expect(swap?.family).toBe("unusual");
    expect(swap?.url).toBe(source.unusual[5].url);
    exclude.add(gameUrlKey(source.unusual[5].url) ?? "");
    expect(swapGame(source, "unusual", exclude)).toBeNull();
  });
});

describe("isAdded", () => {
  it("a page whose game is in the routine reads as added", () => {
    const page = source.known[0];
    const routine: Game[] = [
      {
        id: 1,
        name: "Mine",
        url: "https://www.known0.example.com",
        position: 0,
      },
    ];
    expect(isAdded(page, routine)).toBe(true);
    expect(isAdded(source.known[1], routine)).toBe(false);
  });
});

describe("STARTER_FALLBACK", () => {
  it("every shipped game has a valid https URL and a unique key", () => {
    expect(STARTER_FALLBACK.known).toHaveLength(10);
    expect(STARTER_FALLBACK.unusual).toHaveLength(6);
    const all = [...STARTER_FALLBACK.known, ...STARTER_FALLBACK.unusual];
    for (const game of all) {
      expect(isValidGameUrl(game.url)).toBe(true);
      expect(game.loved).toBeNull();
      expect(game.description).toBeNull();
    }
    const seen = new Set(all.map((g) => gameUrlKey(g.url)));
    expect(seen.has(null)).toBe(false);
    expect(seen.size).toBe(all.length);
  });
});
