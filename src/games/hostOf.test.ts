import { expect, test } from "vitest";
import { hostOf } from "./hostOf";

test("hostOf keeps the host without www", () => {
  expect(hostOf("https://www.farflung.ca/play?x=1")).toBe("farflung.ca");
  expect(hostOf("https://scrandle.com/")).toBe("scrandle.com");
  expect(hostOf("not a url")).toBe("not a url");
});
