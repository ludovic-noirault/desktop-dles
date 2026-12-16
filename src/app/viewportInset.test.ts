import { expect, it } from "vitest";
import { viewportInset } from "./viewportInset";

// Same cases as `viewport_inset` in src-tauri/src/games.rs.
it("is the part of the ui webview frame above the page", () => {
  expect(viewportInset(800, 768)).toBe(32);
});

it("is zero when the page fills the frame or exceeds it", () => {
  expect(viewportInset(800, 800)).toBe(0);
  expect(viewportInset(768, 800)).toBe(0);
});
