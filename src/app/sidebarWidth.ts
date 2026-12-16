export const DEFAULT_SIDEBAR_WIDTH = 352;
export const MIN_SIDEBAR_WIDTH = 180;
/** The narrowest game panel whose header still shows every action.
 * The window's minimum width in `src-tauri/src/lib.rs` is this plus the minimum sidebar. */
export const MIN_PANEL_WIDTH = 640;

export function clampSidebarWidth(width: number, windowWidth: number): number {
  const max = Math.max(
    MIN_SIDEBAR_WIDTH,
    Math.min(Math.floor(windowWidth / 2), windowWidth - MIN_PANEL_WIDTH),
  );
  return Math.min(max, Math.max(MIN_SIDEBAR_WIDTH, width));
}

const KEY_STEP = 16;

// The width a key gives the sidebar, or null for a key the resizer ignores.
export function resizeByKey(
  key: string,
  width: number,
  windowWidth: number,
): number | null {
  switch (key) {
    case "ArrowLeft":
      return clampSidebarWidth(width - KEY_STEP, windowWidth);
    case "ArrowRight":
      return clampSidebarWidth(width + KEY_STEP, windowWidth);
    case "Home":
      return MIN_SIDEBAR_WIDTH;
    case "End":
      return clampSidebarWidth(Number.POSITIVE_INFINITY, windowWidth);
    case "Enter":
      return DEFAULT_SIDEBAR_WIDTH;
    default:
      return null;
  }
}
