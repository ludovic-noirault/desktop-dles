import { expect, test } from "vitest";
import type { StoredPick } from "../storage/pickRepo";
import {
  type PickLoad,
  pickLoadReducer,
  pickLoadView,
  startingPickLoad,
} from "./pickLoad";

const pick = { slug: "wordle", day: "2026-12-15" } as StoredPick;
const DAY = "2026-12-15";
const NEXT_DAY = "2026-12-16";

test("a load starts in the loading state for its day", () => {
  expect(startingPickLoad(DAY)).toEqual({ status: "loading", day: DAY });
});

test("a loaded pick replaces the loading state", () => {
  const state = pickLoadReducer(startingPickLoad(DAY), {
    type: "picked",
    day: DAY,
    pick,
  });
  expect(state).toEqual({ status: "picked", day: DAY, pick });
});

test("an exhausted catalog is its own state, not a failure", () => {
  const state = pickLoadReducer(startingPickLoad(DAY), {
    type: "exhausted",
    day: DAY,
  });
  expect(state).toEqual({ status: "exhausted", day: DAY });
});

test("a failed load is failed and not retrying", () => {
  const state = pickLoadReducer(startingPickLoad(DAY), {
    type: "failed",
    day: DAY,
  });
  expect(state).toEqual({ status: "failed", day: DAY, retrying: false });
});

test("retry after a failure stays failed while loading, so the card stays mounted", () => {
  const failed = pickLoadReducer(startingPickLoad(DAY), {
    type: "failed",
    day: DAY,
  });
  const state = pickLoadReducer(failed, { type: "start", day: DAY });
  expect(state).toEqual({ status: "failed", day: DAY, retrying: true });
  expect(pickLoadView(state, DAY)).toMatchObject({
    failed: true,
    loading: true,
  });
});

test("retry that succeeds leaves the failed card for the pick", () => {
  const retrying: PickLoad = { status: "failed", day: DAY, retrying: true };
  const state = pickLoadReducer(retrying, { type: "picked", day: DAY, pick });
  expect(state).toEqual({ status: "picked", day: DAY, pick });
});

test("a day change resets an exhausted state", () => {
  const exhausted: PickLoad = { status: "exhausted", day: DAY };
  expect(pickLoadReducer(exhausted, { type: "start", day: NEXT_DAY })).toEqual({
    status: "loading",
    day: NEXT_DAY,
  });
});

test("a day change resets a failed state, even a retrying one", () => {
  const failed: PickLoad = { status: "failed", day: DAY, retrying: true };
  expect(pickLoadReducer(failed, { type: "start", day: NEXT_DAY })).toEqual({
    status: "loading",
    day: NEXT_DAY,
  });
});

test("an event for another day than the state's is ignored", () => {
  const state = startingPickLoad(NEXT_DAY);
  expect(pickLoadReducer(state, { type: "failed", day: DAY })).toBe(state);
});

test("the view of a state from another day is a plain load", () => {
  const exhausted: PickLoad = { status: "exhausted", day: DAY };
  expect(pickLoadView(exhausted, NEXT_DAY)).toEqual({
    pick: null,
    failed: false,
    loading: true,
    exhausted: false,
  });
});

test("the view exposes the pick only when picked", () => {
  const picked: PickLoad = { status: "picked", day: DAY, pick };
  expect(pickLoadView(picked, DAY)).toEqual({
    pick,
    failed: false,
    loading: false,
    exhausted: false,
  });
});
