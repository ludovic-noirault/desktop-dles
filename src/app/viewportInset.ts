import { getCurrentWebview } from "@tauri-apps/api/webview";
import { getCurrentWindow } from "@tauri-apps/api/window";

/** How far the `ui` webview's frame reaches above the page it displays. Mirrors `viewport_inset` in `src-tauri/src/games.rs`. */
export function viewportInset(
  uiHeight: number,
  viewportHeight: number,
): number {
  return Math.max(0, uiHeight - viewportHeight);
}

/**
 * Native menus take window coordinates, `getBoundingClientRect` gives page ones:
 * add this to a page `y`, as Rust does for the game webviews (`with_inset`).
 * Read in the frontend, not through a Rust command: a new command would need a
 * new capability permission, and `core:webview:allow-webview-size` is already in `core:default`.
 */
export async function pageInset(): Promise<number> {
  const [size, scale] = await Promise.all([
    getCurrentWebview().size(),
    getCurrentWindow().scaleFactor(),
  ]);
  return viewportInset(size.height / scale, window.innerHeight);
}
