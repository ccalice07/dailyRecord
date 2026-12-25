import test from "node:test";
import assert from "node:assert/strict";
import { findPeriods, cycleAt } from "../../js/lib/cycle.js";
import { shift } from "../../js/lib/date.js";

// periods(["2026-01-01", 5], …): flow 3 for the first day, 2 for the rest.
const make = (...ps) => { const m = new Map(); ps.forEach(([s, n]) => { for (let i = 0; i < n; i++) m.set(shift(s, i), { period: { flow: i ? 2 : 3 } }); }); return m; };

test("one period: assumes 28 days", () => {
  const p = findPeriods(make(["2026-01-01", 5]));
  assert.deepEqual(p, { starts: ["2026-01-01"], lens: [5] });
  const c = cycleAt(p, "2026-01-10", false);
  assert.equal(c.day, 10); assert.equal(c.cycleLen, 28); assert.equal(c.measured, false); assert.equal(c.phase, "濾泡期");
  assert.equal(c.next, "2026-01-29");
});
test("before the first period: null", () => {
  assert.equal(cycleAt(findPeriods(make(["2026-01-01", 5])), "2025-12-31", false), null);
});
test("flow 1 alone doesn't start a period; gaps under 10 days merge", () => {
  const m = make(["2026-01-01", 4]); m.set("2026-01-08", { period: { flow: 2 } }); m.set("2026-02-01", { period: { flow: 1 } });
  assert.deepEqual(findPeriods(m).starts, ["2026-01-01"]);
});
test("gap boundaries: 21 and 45 count, 20 and 46 are ignored", () => {
  const len = (a, b) => cycleAt(findPeriods(make([a, 5], [b, 5])), b, true).cycleLen;
  assert.equal(len("2026-01-01", shift("2026-01-01", 21)), 21);
  assert.equal(len("2026-01-01", shift("2026-01-01", 45)), 45);
  assert.equal(len("2026-01-01", shift("2026-01-01", 46)), 28);
});
test("phases over a 30-day cycle", () => {
  const p = findPeriods(make(["2026-01-01", 5], ["2026-01-31", 5]));
  const ph = (d) => cycleAt(p, d, false).phase;
  assert.equal(ph("2026-02-04"), "月經期");   // day 5
  assert.equal(ph("2026-02-10"), "濾泡期");   // day 11
  assert.equal(ph("2026-02-15"), "排卵期");   // day 16 = ovulation (30 − 14)
  assert.equal(ph("2026-02-25"), "黃體期");
  assert.equal(ph("2026-03-05"), "延遲");     // day 34
  assert.equal(cycleAt(p, "2026-03-05", false).untilNext, -3);
});
