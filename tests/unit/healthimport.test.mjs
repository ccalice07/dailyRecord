import test from "node:test";
import assert from "node:assert/strict";
import { parseHealthSleep, sleepByDay } from "../../js/lib/healthimport.js";

const text = [
  "2026-12-24 23:40,2026-12-25 02:00,核心",
  "2026-12-25 02:00,2026-12-25 02:15,清醒",
  "2026-12-25 02:15,2026-12-25 03:10,深層",   // 15 min gap (awake) → same night
  "2026-12-25 03:10,2026-12-25 07:30,REM",
  "2026-12-25 18:20|2026-12-25 19:05|核心",   // evening nap
  "garbage line",
  "2026-12-25 10:00,2026-12-25 09:00",        // end before start
].join("\n");

test("parse joins stages of one night and skips awake/bad lines", () => {
  const s = parseHealthSleep(text);
  assert.equal(s.length, 2);
  assert.equal((s[0][1] - s[0][0]) / 60e3, 470);
});
test("main sleep and naps by wake-up day", () => {
  const d = sleepByDay(parseHealthSleep(text)).get("2026-12-25");
  assert.equal(d.bed, "23:40"); assert.equal(d.wake, "07:30"); assert.equal(d.mainMin, 470);
  assert.deepEqual(d.naps, [{ start: "18:20", end: "19:05", min: 45 }]);
});
test("short nights only: no main sleep", () => {
  const d = sleepByDay(parseHealthSleep("2026-12-25 13:00,2026-12-25 14:00")).get("2026-12-25");
  assert.equal(d.bed, undefined); assert.equal(d.naps.length, 1);
});
test("ISO dates with offset", () => {
  assert.equal(parseHealthSleep("2026-12-24T23:00:00+08:00,2026-12-25T07:00:00+08:00,Asleep").length, 1);
});
