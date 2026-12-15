import { describe, expect, it } from "vitest";
import { phaseFor } from "./useTear";

describe("phaseFor", () => {
  it("tears cleanly when the routine ends with a finished game", () => {
    expect(phaseFor("open", "done", false)).toBe("tearing");
  });
  it("breaks the tear when every game was ignored", () => {
    expect(phaseFor("open", "closed", false)).toBe("broken-tearing");
  });
  it("does not tear when the day is already over or reopens", () => {
    expect(phaseFor("done", "closed", false)).toBe("idle");
    expect(phaseFor("closed", "open", false)).toBe("idle");
    expect(phaseFor("open", "open", false)).toBe("idle");
  });
  it("swaps at once under reduced motion", () => {
    expect(phaseFor("open", "done", true)).toBe("idle");
    expect(phaseFor("open", "closed", true)).toBe("idle");
  });
});
