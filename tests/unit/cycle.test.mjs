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

import { cyclePhases, cycleDayTips } from "../../js/lib/cycle.js";
test("cyclePhases: 28-day cycle, 5-day period", () => {
  const ph = cyclePhases({ starts: ["2026-01-01"], cycleLen: 28, periodLen: 5 });
  assert.deepEqual(ph.map((p) => [p.phase, p.from, p.to]), [["月經期", "2026-01-01", "2026-01-05"], ["濾泡期", "2026-01-06", "2026-01-12"],
    ["排卵期", "2026-01-13", "2026-01-15"], ["黃體期", "2026-01-16", "2026-01-28"]]);
  assert.equal(ph.reduce((s, p) => s + p.days, 0), 28, "no gaps or overlaps");
});
test("cyclePhases: matches cycleAt day by day", () => {
  for (const len of [24, 28, 34, 42]) {
    const days = make(["2026-01-01", 5], [shift("2026-01-01", len), 5]);
    const p = findPeriods(days), start = shift("2026-01-01", len);
    const ci = cycleAt(p, start, false), ph = cyclePhases(ci);
    for (let d = 1; d <= ci.cycleLen; d++) {
      const date = shift(start, d - 1), at = cycleAt(p, date, false).phase, hit = ph.find((x) => x.from <= date && date <= x.to);
      assert.equal(hit && hit.phase, at, len + " day " + d);
    }
  }
});
test("cyclePhases: short cycle drops the empty follicular phase; nothing without data", () => {
  const ph = cyclePhases({ starts: ["2026-01-01"], cycleLen: 21, periodLen: 7 });
  assert.deepEqual(ph.map((p) => p.phase), ["月經期", "排卵期", "黃體期"]);
  assert.equal(ph.reduce((s, p) => s + p.days, 0), 21);
  assert.deepEqual(cyclePhases(null), []);
});
test("cycleDayTips: rules fire and stay quiet", () => {
  assert.deepEqual(cycleDayTips("濾泡期", {}), []);
  assert.deepEqual(cycleDayTips("月經期", { pain: 1, sleepH: 7, energy: 3, hour: 10, water: 0, waterGoal: 8 }), []);
  assert.match(cycleDayTips("月經期", { pain: 2 })[0].why, /經痛：中度/);
  assert.match(cycleDayTips("濾泡期", { sleepH: 5.24 })[0].why, /5.2 小時/);
  assert.match(cycleDayTips("月經期", { energy: 1 })[0].text, /鐵質/);
  assert.doesNotMatch(cycleDayTips("濾泡期", { energy: 1 })[0].text, /鐵質/);
  assert.equal(cycleDayTips("濾泡期", { mood: 1 }).length, 0, "mood rule only before a period");
  assert.match(cycleDayTips("黃體期", { symptoms: ["焦慮"] })[0].why, /焦慮/);
  assert.equal(cycleDayTips("濾泡期", { symptoms: ["失眠"] }).length, 0);
  assert.match(cycleDayTips("排卵期", { symptoms: ["失眠"] })[0].text, /涼爽/);
  assert.match(cycleDayTips("濾泡期", { symptoms: ["頭痛"] })[0].why, /頭痛/);
  assert.match(cycleDayTips("黃體期", { nut: { sodium: 3453, fiber: 11, n: 3 } })[0].why, /3453 mg/);
  assert.match(cycleDayTips("排卵期", { nut: { sodium: 1000, fiber: 4, n: 2 } })[0].why, /纖維約 4 g/);
  assert.equal(cycleDayTips("排卵期", { nut: { sodium: 1000, fiber: 4, n: 1 } }).length, 0, "one meal is too early to judge fiber");
  assert.equal(cycleDayTips("濾泡期", { hour: 14, water: 0, waterGoal: 8 }).length, 0, "water only from 15:00");
  assert.match(cycleDayTips("黃體期", { hour: 16, water: 2, waterGoal: 8 })[0].why, /2／8 杯/);
  const many = cycleDayTips("月經期", { pain: 3, sleepH: 4, energy: 1, symptoms: ["頭痛", "胃不舒服"], hour: 20, water: 0, waterGoal: 8 });
  assert.equal(many.length, 3, "at most three"); assert.match(many[0].why, /經痛/);
});
