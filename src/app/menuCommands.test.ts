import { expect, test } from "vitest";
import {
  ACCELERATORS,
  type MenuCommand,
  routeCommand,
  shortcutLabel,
} from "./menuCommands";

test("shortcutLabel writes symbols on macOS and words elsewhere", () => {
  expect(shortcutLabel("CmdOrCtrl+Enter", true)).toBe("⌘↩");
  expect(shortcutLabel("CmdOrCtrl+Shift+R", true)).toBe("⌘⇧R");
  expect(shortcutLabel("CmdOrCtrl+,", true)).toBe("⌘,");
  expect(shortcutLabel("CmdOrCtrl+Enter", false)).toBe("Ctrl+Enter");
  expect(shortcutLabel("CmdOrCtrl+Shift+R", false)).toBe("Ctrl+Shift+R");
  expect(shortcutLabel("CmdOrCtrl+]", false)).toBe("Ctrl+]");
});

test("accelerators are unique", () => {
  const values = Object.values(ACCELERATORS);
  expect(new Set(values).size).toBe(values.length);
});

test("commands without a current game are ignored", () => {
  const empty = { hasGame: false, trying: false, onRoutine: true };
  expect(routeCommand("finished", empty)).toBeNull();
  expect(routeCommand("reload", empty)).toBeNull();
  expect(routeCommand("settings", empty)).toBe("settings");
  expect(
    routeCommand("finished", { hasGame: true, trying: false, onRoutine: true }),
  ).toBe("finished");
});

test("routine commands are ignored off the Routine page", () => {
  const away = { hasGame: true, trying: false, onRoutine: false };
  const routineOnly: MenuCommand[] = [
    "finished",
    "ignore",
    "next",
    "previous",
    "reload",
    "reload-unblocked",
  ];
  for (const command of routineOnly) {
    expect(routeCommand(command, away)).toBeNull();
  }
  expect(routeCommand("next", away)).toBeNull();
  expect(routeCommand("routine", away)).toBe("routine");
  expect(routeCommand("settings", away)).toBe("settings");
});

test("a trial ignores Finished, Ignore, Next and Previous", () => {
  const trial = { hasGame: true, trying: true, onRoutine: true };
  expect(routeCommand("finished", trial)).toBeNull();
  expect(routeCommand("ignore", trial)).toBeNull();
  expect(routeCommand("next", trial)).toBeNull();
  expect(routeCommand("previous", trial)).toBeNull();
});

test("Next and Previous route when not trying", () => {
  const ctx = { hasGame: true, trying: false, onRoutine: true };
  expect(routeCommand("next", ctx)).toBe("next");
  expect(routeCommand("previous", ctx)).toBe("previous");
});

test("a pick trial on an empty routine still reloads", () => {
  const trial = { hasGame: false, trying: true, onRoutine: true };
  expect(routeCommand("reload", trial)).toBe("reload");
  expect(routeCommand("reload-unblocked", trial)).toBe("reload-unblocked");
  expect(routeCommand("finished", trial)).toBeNull();
});
