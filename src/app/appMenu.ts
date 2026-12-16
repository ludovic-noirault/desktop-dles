import { LogicalPosition } from "@tauri-apps/api/dpi";
import {
  Menu,
  MenuItem,
  PredefinedMenuItem,
  Submenu,
} from "@tauri-apps/api/menu";
import { strings } from "../strings";
import { ACCELERATORS, type MenuCommand } from "./menuCommands";
import { pageInset } from "./viewportInset";

let installed: Promise<void> | undefined;

const isMac = () => navigator.userAgent.includes("Mac");

async function build(onCommand: (c: MenuCommand) => void) {
  const command = (id: MenuCommand, text: string) =>
    MenuItem.new({
      id,
      text,
      accelerator: ACCELERATORS[id],
      action: () => onCommand(id),
    });
  const separator = () => PredefinedMenuItem.new({ item: "Separator" });

  // Predefined items keep copy and paste working in a focused game page.
  const edit = await Submenu.new({
    text: strings.menu.edit,
    items: [
      await PredefinedMenuItem.new({ item: "Undo" }),
      await PredefinedMenuItem.new({ item: "Redo" }),
      await separator(),
      await PredefinedMenuItem.new({ item: "Cut" }),
      await PredefinedMenuItem.new({ item: "Copy" }),
      await PredefinedMenuItem.new({ item: "Paste" }),
      await PredefinedMenuItem.new({ item: "SelectAll" }),
    ],
  });
  const game = await Submenu.new({
    text: strings.menu.game,
    items: [
      await command("finished", strings.routine.finished),
      await command("ignore", strings.routine.ignore),
      await separator(),
      await command("next", strings.menu.next),
      await command("previous", strings.menu.previous),
      await separator(),
      await command("reload", strings.routine.reload),
      await command("reload-unblocked", strings.routine.reloadUnblocked),
      await separator(),
      await command("routine", strings.menu.routine),
      await command("settings", strings.menu.settings),
    ],
  });
  const window = await Submenu.new({
    text: strings.menu.window,
    items: [
      await PredefinedMenuItem.new({ item: "Minimize" }),
      await PredefinedMenuItem.new({ item: "CloseWindow" }),
    ],
  });
  if (isMac()) {
    // The app submenu holds macOS-only items (About, Hide, Quit); the system menu bar shows it first.
    const app = await Submenu.new({
      text: strings.appName,
      items: [
        await PredefinedMenuItem.new({ item: { About: null } }),
        await separator(),
        await PredefinedMenuItem.new({ item: "Hide" }),
        await PredefinedMenuItem.new({ item: "HideOthers" }),
        await PredefinedMenuItem.new({ item: "ShowAll" }),
        await separator(),
        await PredefinedMenuItem.new({ item: "Quit" }),
      ],
    });
    const menu = await Menu.new({ items: [app, edit, game, window] });
    await menu.setAsAppMenu();
  } else {
    // Windows has no system menu bar: the menu hangs off the window, and its
    // accelerators are the shortcuts. Linux takes the same path, not verified.
    const menu = await Menu.new({ items: [edit, game, window] });
    await menu.setAsWindowMenu();
  }
}

/**
 * Builds the native menu once per app start. The menu carries the keyboard shortcuts on every
 * platform, so nothing returns early on non-macOS systems.
 */
export function installAppMenu(
  onCommand: (c: MenuCommand) => void,
): Promise<void> {
  installed ??= build(onCommand);
  return installed;
}

let reloadMenu: Promise<Menu> | undefined;

/**
 * Opens the "Reload without ad blocking" menu at a page position (`getBoundingClientRect`). A native menu:
 * the game webview covers the panel, so React cannot draw anything over it.
 * The item reports the same command as the Game menu.
 */
export async function popupReloadMenu(
  at: { x: number; y: number },
  onCommand: (c: MenuCommand) => void,
): Promise<void> {
  reloadMenu ??= MenuItem.new({
    id: "reload-unblocked-popup",
    text: strings.routine.reloadUnblocked,
    action: () => onCommand("reload-unblocked"),
  }).then((item) => Menu.new({ items: [item] }));
  const [menu, inset] = await Promise.all([
    reloadMenu,
    // Without the inset the popup still opens, a few pixels off (Rust degrades the same way).
    pageInset().catch(() => 0),
  ]);
  await menu.popup(new LogicalPosition(at.x, at.y + inset));
}
