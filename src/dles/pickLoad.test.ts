import { expect, test } from "vitest";
import { type PickLoad, pickLoadReducer } from "./pickLoad";

const idle: PickLoad = { busy: false, failed: false };

test("start marks the load busy", () => {
  expect(pickLoadReducer(idle, "start")).toEqual({ busy: true, failed: false });
});

test("a loaded pick leaves failed false and busy false", () => {
  const state = pickLoadReducer({ busy: true, failed: false }, "loaded");
  expect(state).toEqual(idle);
});

test("a failed load leaves failed true and busy false", () => {
  const state = pickLoadReducer({ busy: true, failed: false }, "error");
  expect(state).toEqual({ busy: false, failed: true });
});

test("retry after a failure keeps failed while loading, so the card stays mounted", () => {
  const state = pickLoadReducer({ busy: false, failed: true }, "start");
  expect(state).toEqual({ busy: true, failed: true });
});
