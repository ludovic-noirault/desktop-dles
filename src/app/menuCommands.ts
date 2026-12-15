export type MenuCommand =
  | "finished"
  | "ignore"
  | "next"
  | "previous"
  | "reload"
  | "reload-unblocked"
  | "settings"
  | "routine";

export const ACCELERATORS: Record<MenuCommand, string> = {
  finished: "CmdOrCtrl+Enter",
  ignore: "CmdOrCtrl+Shift+Enter",
  next: "CmdOrCtrl+]",
  previous: "CmdOrCtrl+[",
  reload: "CmdOrCtrl+R",
  "reload-unblocked": "CmdOrCtrl+Shift+R",
  settings: "CmdOrCtrl+,",
  routine: "CmdOrCtrl+1",
};

const MAC_KEYS: Record<string, string> = {
  cmdorctrl: "⌘",
  shift: "⇧",
  enter: "↩",
};

/** An accelerator as the menu shows it: `⌘⇧R` on macOS, `Ctrl+Shift+R` elsewhere. */
export function shortcutLabel(accelerator: string, mac: boolean): string {
  const parts = accelerator.split("+");
  // A trailing "+" would be the key itself; no accelerator here uses it.
  if (mac) {
    return parts.map((p) => MAC_KEYS[p.toLowerCase()] ?? p).join("");
  }
  return parts.map((p) => (p === "CmdOrCtrl" ? "Ctrl" : p)).join("+");
}

const ANYWHERE: ReadonlySet<MenuCommand> = new Set(["settings", "routine"]);

/** The command when it applies right now, null when it must be ignored. */
export function routeCommand(
  command: MenuCommand,
  ctx: { hasGame: boolean; onRoutine: boolean },
): MenuCommand | null {
  if (ANYWHERE.has(command)) return command;
  return ctx.hasGame && ctx.onRoutine ? command : null;
}
