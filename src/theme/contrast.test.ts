import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { contrastRatio, readTokens } from "./contrast";

const TEXT_PAIRS = [
  // at least 4.5
  ["--ink", "--paper"],
  ["--muted", "--paper"],
  ["--red-ink", "--paper"],
  ["--error", "--paper"],
  ["--plate-ink", "--plate"],
  ["--plate-muted", "--plate"],
  ["--board-ink", "--board"],
  ["--ink", "--desk"],
  ["--on-red", "--red"],
  ["--on-red", "--red-pressed"],
] as const;
const UI_PAIRS = [
  // at least 3
  ["--red", "--paper"],
  ["--focus", "--paper"],
  ["--focus", "--board"],
  ["--focus", "--desk"],
  // The edge of the starter pad's stubs, which are buttons.
  ["--muted", "--desk"],
  ["--disabled-ink", "--paper"],
  ["--disabled-border", "--paper"],
  ["--rule", "--paper"],
] as const;

const tokens = readTokens(readFileSync("src/tokens.css", "utf8"));

describe("contrastRatio", () => {
  it("is 21 for black on white", () => {
    expect(contrastRatio("#000000", "#ffffff")).toBeCloseTo(21, 2);
  });
});

describe.each(["light", "dark"] as const)("%s scheme", (scheme) => {
  const values = tokens[scheme];
  it.each(TEXT_PAIRS)("%s on %s reaches 4.5", (fg, bg) => {
    expect(contrastRatio(values[fg], values[bg])).toBeGreaterThanOrEqual(4.5);
  });
  it.each(UI_PAIRS)("%s on %s reaches 3", (fg, bg) => {
    expect(contrastRatio(values[fg], values[bg])).toBeGreaterThanOrEqual(3);
  });
});
