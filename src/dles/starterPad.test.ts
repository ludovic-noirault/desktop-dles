import { afterEach, describe, expect, it, vi } from "vitest";
import type { Game } from "../routine/types";
import { gameUrlKey, type LovedGame } from "./catalog";
import type { StarterGame } from "./starter";
import { STARTER_FALLBACK } from "./starterFallback";
import {
  canAdd,
  gameToUndo,
  loadPad,
  loadSource,
  type PadState,
  padReducer,
} from "./starterPad";

function page(n: number): StarterGame {
  return {
    name: `Game ${n}`,
    url: `https://game${n}.example.com/`,
    description: null,
    categories: [],
    loved: null,
    family: "known",
  };
}

function ready(count = 3, current = 0): Extract<PadState, { status: "ready" }> {
  const pages = Array.from({ length: count }, (_, i) => page(i));
  return {
    status: "ready",
    pages,
    current,
    shown: new Set(pages.map((p) => gameUrlKey(p.url) as string)),
    fromDles: true,
  };
}

const lovedList: LovedGame[] = Array.from({ length: 30 }, (_, i) => ({
  slug: `g${i}`,
  name: `G ${i}`,
  url: `https://g${i}.example.com/`,
  description: null,
  categories: [],
  loved: 100 - i,
}));

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("loadSource", () => {
  it("uses dles.gg when it answers in time", async () => {
    const out = await loadSource(async () => lovedList);
    expect(out.fromDles).toBe(true);
    expect(out.source.known).toHaveLength(20);
  });

  it("falls back on null, on an empty list, and after 3000 ms", async () => {
    expect(await loadSource(async () => null)).toEqual({
      source: STARTER_FALLBACK,
      fromDles: false,
    });
    expect((await loadSource(async () => [])).fromDles).toBe(false);

    vi.useFakeTimers();
    const slow = loadSource(
      () =>
        new Promise((resolve) => setTimeout(() => resolve(lovedList), 3500)),
    );
    await vi.advanceTimersByTimeAsync(3000);
    const out = await slow;
    expect(out).toEqual({ source: STARTER_FALLBACK, fromDles: false });
    await vi.advanceTimersByTimeAsync(1000);
  });
});

describe("loadPad", () => {
  const none = () => new Set<string>();

  it("draws five pages from dles.gg when it answers", async () => {
    const out = await loadPad(async () => lovedList, none);
    expect(out.fromDles).toBe(true);
    expect(out.pages).toHaveLength(5);
  });

  it("draws from the shipped list when the loved list rejects", async () => {
    const out = await loadPad(() => Promise.reject(new Error("down")), none);
    expect(out.fromDles).toBe(false);
    expect(out.source).toBe(STARTER_FALLBACK);
    expect(out.pages).toHaveLength(5);
  });

  it("draws from the shipped list when the draw from dles.gg throws", async () => {
    // An entry the parser should never let through: the draw throws on it.
    const broken = [{ ...lovedList[0], url: undefined as unknown as string }];
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    const out = await loadPad(async () => broken, none);
    expect(out.fromDles).toBe(false);
    expect(out.source).toBe(STARTER_FALLBACK);
    expect(out.pages).toHaveLength(5);
  });

  it("draws from the shipped list when the source conversion throws", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    const out = await loadPad(
      async () => lovedList,
      none,
      undefined,
      () => {
        throw new Error("bad loved list");
      },
    );
    expect(out.fromDles).toBe(false);
    expect(out.source).toBe(STARTER_FALLBACK);
    expect(out.pages).toHaveLength(5);
  });

  it("reads the exclusions at draw time", async () => {
    const wordle = "nytimes.com/games/wordle";
    const out = await loadPad(
      () => Promise.reject(new Error("down")),
      () => new Set([wordle]),
    );
    expect(out.pages.map((p) => gameUrlKey(p.url))).not.toContain(wordle);
  });
});

describe("padReducer", () => {
  it("ignores a second load once ready", () => {
    const state = ready();
    const next = padReducer(state, {
      type: "loaded",
      pages: [page(9)],
      fromDles: false,
    });
    expect(next).toBe(state);
  });

  it("turns loading into ready on load", () => {
    const next = padReducer(
      { status: "loading" },
      { type: "loaded", pages: [page(1), page(2)], fromDles: true },
    );
    expect(next).toMatchObject({ status: "ready", current: 0, fromDles: true });
    if (next.status === "ready") expect(next.shown.size).toBe(2);
  });

  it("next stops on the last page and goto reaches any page", () => {
    let state: PadState = ready(3, 2);
    state = padReducer(state, { type: "next" });
    expect(state).toMatchObject({ current: 3 });
    state = padReducer(state, { type: "next" });
    expect(state).toMatchObject({ current: 3 });
    state = padReducer(state, { type: "goto", index: 1 });
    expect(state).toMatchObject({ current: 1 });
    state = padReducer(state, { type: "goto", index: 3 });
    expect(state).toMatchObject({ current: 3 });
  });

  it("goto stays between the first page and the last one", () => {
    let state: PadState = ready(3, 1);
    state = padReducer(state, { type: "goto", index: 9 });
    expect(state).toMatchObject({ current: 3 });
    state = padReducer(state, { type: "goto", index: -2 });
    expect(state).toMatchObject({ current: 0 });
  });

  it("swapped replaces one page and adds its key to shown", () => {
    const state = ready();
    const game = page(7);
    const next = padReducer(state, { type: "swapped", index: 1, game });
    if (next.status !== "ready") throw new Error("not ready");
    expect(next.pages[1]).toBe(game);
    expect(next.pages[0]).toBe(state.pages[0]);
    expect(next.shown.has(gameUrlKey(game.url) as string)).toBe(true);
    expect(next.shown.has(gameUrlKey(page(1).url) as string)).toBe(true);
  });
});

describe("guards", () => {
  const inRoutine: Game = {
    id: 4,
    name: "G",
    url: "https://game1.example.com",
    position: 0,
  };

  it("add is ignored while a write runs and on a page already in the routine", () => {
    expect(canAdd(page(0), [], false)).toBe(true);
    expect(canAdd(page(0), [], true)).toBe(false);
    expect(canAdd(page(1), [inRoutine], false)).toBe(false);
  });

  it("undo of a page whose game left the routine does nothing", () => {
    expect(gameToUndo(page(1), [inRoutine])).toBe(inRoutine);
    expect(gameToUndo(page(1), [])).toBeNull();
  });
});
