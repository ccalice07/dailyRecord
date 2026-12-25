import test from "node:test";
import assert from "node:assert/strict";
import { applySnapshot } from "../../js/lib/sync.js";

test("own write echo is no change; edits, adds and deletes are", () => {
  const m = new Map([["a", { updatedAt: "1", water: 1 }], ["b", { updatedAt: "1" }]]);
  assert.equal(applySnapshot(m, [["a", { updatedAt: "1", water: 1 }], ["b", { updatedAt: "1" }]]).size, 0);
  const ch = applySnapshot(m, [["a", { updatedAt: "2", water: 3 }], ["c", { updatedAt: "1" }]]);
  assert.deepEqual([...ch].sort(), ["a", "b", "c"]);
  assert.equal(m.get("a").water, 3); assert.equal(m.has("b"), false);
});
test("records without updatedAt compare by content", () => {
  const m = new Map([["a", { water: 1 }]]);
  assert.equal(applySnapshot(m, [["a", { water: 1 }]]).size, 0);
  assert.equal(applySnapshot(m, [["a", { water: 2 }]]).size, 1);
});

import { DayMap, lowerBound } from "../../js/lib/daymap.js";
test("DayMap keeps keys sorted and ranges with binary search", () => {
  const m = new DayMap([["2026-01-03", 1], ["2026-01-01", 1]]);
  m.set("2026-01-02", 1);
  assert.deepEqual(m.sortedKeys(), ["2026-01-01", "2026-01-02", "2026-01-03"]);
  const before = m.sortedKeys(); m.set("2026-01-02", 2);
  assert.equal(m.sortedKeys(), before, "updating a value keeps the cached array");
  assert.deepEqual(m.range("2026-01-02"), ["2026-01-02", "2026-01-03"]);
  assert.deepEqual(m.range(null, "2026-01-01"), ["2026-01-01"]);
  assert.deepEqual(m.range("2026-01-04"), []);
  m.delete("2026-01-01"); assert.deepEqual(m.sortedKeys(), ["2026-01-02", "2026-01-03"]);
  m.clear(); assert.deepEqual(m.sortedKeys(), []);
  assert.equal(lowerBound(["a", "c"], "b"), 1);
});

test("DayMap remembers touched keys for saving", () => {
  const m = new DayMap(); m.takeTouched();
  m.set("a", 1); m.set("b", 2); m.delete("a");
  assert.deepEqual([...m.takeTouched()].sort(), ["a", "b"]);
  assert.equal(m.takeTouched().size, 0);
  m.clear(); assert.deepEqual([...m.takeTouched()], ["b"]);
});
