import { invoke } from "@tauri-apps/api/core";
import type { ThemeChoice } from "../storage/gamesRepo";

/** Sets the window theme through Rust; `null` hands it back to the system. */
export const applyTheme = (choice: ThemeChoice): Promise<void> =>
  invoke("set_theme", { theme: choice === "system" ? null : choice });
