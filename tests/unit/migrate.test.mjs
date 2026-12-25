import test from "node:test";
import assert from "node:assert/strict";
import { migrateDays, SCHEMA_VERSION } from "../../js/lib/migrate.js";

test("v1 normalizes old formats and reports only changed days", () => {
  const d = new Map([
    ["a", { water: "3", health: { symptoms: "頭痛、疲倦" } }],
    ["b", { water: 2, sleep: { naps: [{ min: 20 }, { min: 15 }] } }],
    ["c", { water: 1, health: { symptoms: [] } }],
  ]);
  const ch = migrateDays(d, 0);
  assert.deepEqual([...ch].sort(), ["a", "b"]);
  assert.equal(d.get("a").water, 3);
  assert.deepEqual(d.get("a").health.symptoms, ["頭痛", "疲倦"]);
  assert.equal(d.get("b").sleep.nap, 35);
});
test("already current: nothing runs", () => {
  const d = new Map([["a", { water: "3" }]]);
  assert.equal(migrateDays(d, SCHEMA_VERSION).size, 0);
  assert.equal(d.get("a").water, "3");
});
