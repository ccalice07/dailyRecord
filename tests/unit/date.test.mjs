import test from "node:test";
import assert from "node:assert/strict";
import { shift, diffDays, mean, sleepMin } from "../../js/lib/date.js";

test("shift crosses month, year and leap day", () => {
  assert.equal(shift("2026-01-31", 1), "2026-02-01");
  assert.equal(shift("2026-12-31", 1), "2027-01-01");
  assert.equal(shift("2028-02-28", 1), "2028-02-29");
  assert.equal(shift("2026-03-01", -1), "2026-02-28");
});
test("diffDays is whole days, also across DST-like boundaries", () => {
  assert.equal(diffDays("2026-03-01", "2026-04-01"), 31);
  assert.equal(diffDays("2026-04-01", "2026-03-01"), -31);
});
test("mean", () => {
  assert.equal(mean([]), null);
  assert.equal(mean([1, 2, 3, 4]), 2.5);
});
test("sleepMin across midnight, same day and missing", () => {
  assert.equal(sleepMin({ bed: "23:30", wake: "07:00" }), 450);
  assert.equal(sleepMin({ bed: "01:20", wake: "08:00" }), 400);
  assert.equal(sleepMin({ bed: "07:00", wake: "07:00" }), 1440);
  assert.equal(sleepMin({ bed: "23:00" }), null);
  assert.equal(sleepMin(null), null);
});
