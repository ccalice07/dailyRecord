import test from "node:test";
import assert from "node:assert/strict";
import { parseSet, sleepDebtOf } from "../../js/lib/stats.js";

test("parseSet formats", () => {
  assert.deepEqual(parseSet("4kg×12"), { kg: 4, reps: 12 });
  assert.deepEqual(parseSet("3x10 8kg"), { kg: 8, reps: 10 });
  assert.deepEqual(parseSet("3kg×12×3"), { kg: 3, reps: 12 });
  assert.deepEqual(parseSet("2.5 公斤"), { kg: 2.5, reps: null });
  assert.deepEqual(parseSet("12下"), { kg: null, reps: 12 });
  assert.deepEqual(parseSet("15 reps"), { kg: null, reps: 15 });
  assert.equal(parseSet("30 分"), null);
  assert.equal(parseSet(""), null);
  assert.equal(parseSet(undefined), null);
});
test("sleepDebtOf counts only recorded nights", () => {
  const d = new Map([
    ["2026-01-07", { sleep: { bed: "00:00", wake: "06:00" } }], // 6h
    ["2026-01-06", { sleep: { bed: "23:00", wake: "07:00" } }], // 8h
    ["2026-01-05", { water: 3 }],
    ["2025-12-31", { sleep: { bed: "00:00", wake: "01:00" } }], // outside the 7 nights
  ]);
  assert.deepEqual(sleepDebtOf(d, "2026-01-07", 420), { min: 60 - 60, nights: 2 });
  assert.equal(sleepDebtOf(new Map(), "2026-01-07", 420), null);
});
