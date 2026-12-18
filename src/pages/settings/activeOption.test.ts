import { expect, test } from "vitest";
import { nextActive } from "./activeOption";

test("nextActive moves forward and backward, wrapping around", () => {
  const none = [false, false, false];
  expect(nextActive(none, -1, 1)).toBe(0);
  expect(nextActive(none, 2, 1)).toBe(0);
  expect(nextActive(none, -1, -1)).toBe(2);
  expect(nextActive(none, 0, -1)).toBe(2);
});

test("nextActive skips disabled options", () => {
  const middleDisabled = [false, true, false];
  expect(nextActive(middleDisabled, 0, 1)).toBe(2);
  expect(nextActive(middleDisabled, 2, -1)).toBe(0);
});

test("nextActive returns -1 when no option is enabled", () => {
  expect(nextActive([true, true], -1, 1)).toBe(-1);
  expect(nextActive([], -1, 1)).toBe(-1);
});
