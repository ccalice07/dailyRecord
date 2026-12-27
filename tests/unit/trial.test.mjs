import test from "node:test";
import assert from "node:assert/strict";
import { trialInfo, planImport, TRIAL_DAYS } from "../../js/lib/trial.js";

test("trialInfo: 7 days, day 1 is the first", () => {
  assert.equal(TRIAL_DAYS, 7);
  assert.deepEqual(trialInfo("2026-12-27", "2026-12-27"), { daysLeft: 7, over: false });
  assert.deepEqual(trialInfo("2026-12-27", "2027-01-02"), { daysLeft: 1, over: false }); // day 7, across the year
  assert.deepEqual(trialInfo("2026-12-27", "2027-01-03"), { daysLeft: 0, over: true });  // day 8
  assert.deepEqual(trialInfo("2026-01-28", "2026-02-04"), { daysLeft: 0, over: true });  // across a month
  assert.deepEqual(trialInfo("2026-12-30", "2026-12-27"), { daysLeft: 7, over: false }); // clock moved back
});
test("trialInfo: daylight-saving change does not shift the count", () => {
  assert.deepEqual(trialInfo("2026-03-06", "2026-03-12"), { daysLeft: 1, over: false });
});
test("planImport: adds missing days, replaces older ones, keeps newer ones, drops bad ones", () => {
  const local = {
    "2026-12-20": { water: 3, updatedAt: "2026-12-20T10:00:00Z" },
    "2026-12-21": { water: 4, updatedAt: "2026-12-21T10:00:00Z" },
    "2026-12-22": { water: 5, updatedAt: "2026-12-22T09:00:00Z" },
    "not-a-date": { water: 1 },
  };
  const remote = { "2026-12-21": { water: 1, updatedAt: "2026-12-21T08:00:00Z" }, "2026-12-22": { water: 9, updatedAt: "2026-12-22T12:00:00Z" } };
  const p = planImport(local, remote);
  assert.deepEqual(p.write.map(([k]) => k), ["2026-12-20", "2026-12-21"]);
  assert.equal(p.write[0][1].date, "2026-12-20"); assert.equal(p.write[1][1].water, 4);
  assert.equal(p.skipped, 1); assert.deepEqual(p.bad, ["not-a-date"]);
  assert.deepEqual(planImport({}, remote), { write: [], skipped: 0, bad: [] });
});
