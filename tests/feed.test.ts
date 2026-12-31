import test from "node:test";
import assert from "node:assert/strict";
import { readSnapshot } from "../lib/feed";
import { nova } from "../lib/engine";

test("snapshot adapter validates timestamps and marks stale data", () => {
  const now = Date.parse("2026-12-18T12:00:00Z");
  const snapshot = {
    version: 1,
    capturedAt: "2026-12-18T12:00:00Z",
    ledger: nova,
  };
  assert.equal(readSnapshot(snapshot, now).stale, false);
  assert.equal(
    readSnapshot({ ...snapshot, capturedAt: "2026-12-16T12:00:00Z" }, now)
      .stale,
    true,
  );
  assert.throws(() =>
    readSnapshot({ ...snapshot, capturedAt: "2026-12-19T12:00:00Z" }, now),
  );
  assert.throws(() => readSnapshot({ ...snapshot, version: 2 }, now));
  assert.equal(readSnapshot(nova, now).capturedAt, undefined);
});
