import { describe, expect, it } from "vitest";
import {
  clampSidebarWidth,
  DEFAULT_SIDEBAR_WIDTH,
  MIN_PANEL_WIDTH,
  MIN_SIDEBAR_WIDTH,
  resizeByKey,
} from "./sidebarWidth";

describe("clampSidebarWidth", () => {
  it("defaults to 352", () => {
    expect(DEFAULT_SIDEBAR_WIDTH).toBe(352);
  });
  it("raises a width under the minimum", () => {
    expect(clampSidebarWidth(100, 1200)).toBe(180);
  });
  it("keeps a width in range", () => {
    expect(clampSidebarWidth(400, 1200)).toBe(400);
  });
  it("caps at half a wide window", () => {
    expect(clampSidebarWidth(900, 1600)).toBe(800);
  });
  it("leaves the game panel its minimum width", () => {
    expect(clampSidebarWidth(900, 1200)).toBe(1200 - MIN_PANEL_WIDTH);
  });
  it("fits the minimum sidebar and panel in the minimum window", () => {
    expect(clampSidebarWidth(900, MIN_SIDEBAR_WIDTH + MIN_PANEL_WIDTH)).toBe(
      MIN_SIDEBAR_WIDTH,
    );
  });
  it("keeps the minimum in a tiny window", () => {
    expect(clampSidebarWidth(300, 300)).toBe(180);
  });
});

describe("resizeByKey", () => {
  it("steps by 16 with the arrows", () => {
    expect(resizeByKey("ArrowLeft", 352, 1200)).toBe(336);
    expect(resizeByKey("ArrowRight", 352, 1200)).toBe(368);
  });
  it("jumps to the bounds with Home and End", () => {
    expect(resizeByKey("Home", 352, 1200)).toBe(180);
    expect(resizeByKey("End", 352, 1200)).toBe(560);
  });
  it("resets to the default with Enter", () => {
    expect(resizeByKey("Enter", 500, 1200)).toBe(352);
  });
  it("ignores other keys", () => {
    expect(resizeByKey("a", 352, 1200)).toBeNull();
  });
  it("stays in range at the bounds", () => {
    expect(resizeByKey("ArrowRight", 560, 1200)).toBe(560);
    expect(resizeByKey("ArrowLeft", 180, 1200)).toBe(180);
  });
});
