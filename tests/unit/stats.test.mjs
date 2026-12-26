import test from "node:test";
import assert from "node:assert/strict";
import { parseSet, sleepDebtOf, isActiveDay, activeDaysOfWeek } from "../../js/lib/stats.js";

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

import { anomalies } from "../../js/lib/stats.js";
test("anomalies: weight over 2% in 7 days, 3 short nights", () => {
  const d = new Map([
    ["2026-01-01", { health: { weight: 60 } }],
    ["2026-01-05", { health: { weight: 61.5 } }, ],
    ["2026-01-05", { health: { weight: 61.5 }, sleep: { bed: "02:00", wake: "06:30" } }],
    ["2026-01-06", { sleep: { bed: "01:00", wake: "05:30" } }],
    ["2026-01-07", { sleep: { bed: "03:00", wake: "07:00" } }],
  ]);
  const a = anomalies(d, "2026-01-07");
  assert.deepEqual(a.map((x) => x.kind), ["weight", "sleep"]);
  assert.match(a[0].text, /4 天內增加 1\.5 kg（2\.5%）/);
  assert.match(a[1].text, /4\.5、4\.5、4\.0/);
});
test("anomalies: normal changes and a missing night say nothing", () => {
  const d = new Map([
    ["2026-01-01", { health: { weight: 60 } }], ["2026-01-07", { health: { weight: 60.9 } }],
    ["2026-01-06", { sleep: { bed: "01:00", wake: "05:30" } }], ["2026-01-07", { health: { weight: 60.9 }, sleep: { bed: "01:00", wake: "05:00" } }],
  ]);
  assert.deepEqual(anomalies(d, "2026-01-07"), []);
});

test("isActiveDay: workout other than rest, or exercise minutes", () => {
  assert.equal(isActiveDay(undefined), false);
  assert.equal(isActiveDay({ health: { workout: "rest" } }), false);
  assert.equal(isActiveDay({ health: { workout: "rest", exercise: 20 } }), true);
  assert.equal(isActiveDay({ health: { workout: "A" } }), true);
  assert.equal(isActiveDay({ health: { exercise: 0 } }), false);
});
test("activeDaysOfWeek counts Mon–Sun, optionally only up to a day", () => {
  const days = new Map([
    ["2026-12-21", { health: { workout: "A" } }], ["2026-12-23", { health: { exercise: 30 } }],
    ["2026-12-27", { health: { workout: "B" } }], ["2026-12-28", { health: { workout: "A" } }], // next Monday: not counted
  ]);
  assert.equal(activeDaysOfWeek(days, "2026-12-21"), 3);
  assert.equal(activeDaysOfWeek(days, "2026-12-21", "2026-12-25"), 2);
  assert.equal(activeDaysOfWeek(new Map(), "2026-12-21"), 0);
});
