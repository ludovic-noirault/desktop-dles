export type PickLoad = { busy: boolean; failed: boolean };
export type PickLoadEvent = "start" | "loaded" | "error";

// The state of one load of today's pick. A new load clears an earlier failure,
// so Retry shows nothing stale while it runs.
export function pickLoadReducer(
  _state: PickLoad,
  event: PickLoadEvent,
): PickLoad {
  switch (event) {
    case "start":
      return { busy: true, failed: false };
    case "loaded":
      return { busy: false, failed: false };
    case "error":
      return { busy: false, failed: true };
  }
}
