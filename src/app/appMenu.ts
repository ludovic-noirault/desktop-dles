import {
  Menu,
  MenuItem,
  PredefinedMenuItem,
  Submenu,
} from "@tauri-apps/api/menu";
import { strings } from "../strings";
import { ACCELERATORS, type MenuCommand } from "./menuCommands";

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
  const menu = await Menu.new({ items: [app, edit, game, window] });
  await menu.setAsAppMenu();
}

/** Builds the native app menu once per app start; macOS only until the Windows menu exists. */
export function installAppMenu(
  onCommand: (c: MenuCommand) => void,
): Promise<void> {
  if (!isMac()) return Promise.resolve();
  installed ??= build(onCommand);
  return installed;
}
