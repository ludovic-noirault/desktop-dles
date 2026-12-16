export type PickLoad = { busy: boolean; failed: boolean };
export type PickLoadEvent = "start" | "loaded" | "error";

// The state of one load of today's pick. A new load keeps an earlier failure
// until it resolves: the unavailable card stays mounted, so the focus on Retry
// survives the load.
export function pickLoadReducer(
  state: PickLoad,
  event: PickLoadEvent,
): PickLoad {
  switch (event) {
    case "start":
      return { busy: true, failed: state.failed };
    case "loaded":
      return { busy: false, failed: false };
    case "error":
      return { busy: false, failed: true };
  }
}
