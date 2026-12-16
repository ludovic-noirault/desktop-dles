import type { StoredPick } from "../storage/pickRepo";

// One state for the pick of a day. `failed` keeps `retrying` while a retry
// runs: the unavailable card stays mounted, so the focus on Retry survives.
export type PickLoad =
  | { status: "loading"; day: string }
  | { status: "picked"; day: string; pick: StoredPick }
  | { status: "failed"; day: string; retrying: boolean }
  // The catalog answered but offers nothing new: neither a pick nor a failure.
  | { status: "exhausted"; day: string };

export type PickLoadEvent =
  | { type: "start"; day: string }
  | { type: "picked"; day: string; pick: StoredPick }
  | { type: "exhausted"; day: string }
  | { type: "failed"; day: string };

export const startingPickLoad = (day: string): PickLoad => ({
  status: "loading",
  day,
});

export function pickLoadReducer(
  state: PickLoad,
  event: PickLoadEvent,
): PickLoad {
  if (event.type === "start") {
    // A new day drops yesterday's outcome; a retry on the same day keeps the failure.
    if (state.day !== event.day) return startingPickLoad(event.day);
    return state.status === "failed"
      ? { ...state, retrying: true }
      : startingPickLoad(event.day);
  }
  // A late result for a past day must not land on the current one.
  if (event.day !== state.day) return state;
  switch (event.type) {
    case "picked":
      return { status: "picked", day: event.day, pick: event.pick };
    case "exhausted":
      return { status: "exhausted", day: event.day };
    case "failed":
      return { status: "failed", day: event.day, retrying: false };
  }
}

/** What the sidebar reads; a state from another day counts as a plain load. */
export function pickLoadView(state: PickLoad, day: string) {
  if (state.day !== day) {
    return { pick: null, failed: false, loading: true, exhausted: false };
  }
  return {
    pick: state.status === "picked" ? state.pick : null,
    failed: state.status === "failed",
    loading:
      state.status === "loading" ||
      (state.status === "failed" && state.retrying),
    exhausted: state.status === "exhausted",
  };
}
