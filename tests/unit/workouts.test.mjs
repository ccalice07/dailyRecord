import test from "node:test";
import assert from "node:assert/strict";
import { DEFAULT_WORKOUTS, cleanWorkouts, workoutProblems, cleanWeekPlan, WK_LIMITS } from "../../js/lib/workouts.js";

const PLAN = ["rest", "A", "stretch", "B", "rest", "A", "cardio"];
test("cleanWorkouts: defaults survive unchanged", () => {
  const out = cleanWorkouts(DEFAULT_WORKOUTS);
  assert.deepEqual(out.map((t) => t.id), ["A", "B", "cardio", "stretch", "rest"]);
  assert.equal(out[0].full, "肌力 A：上半身＋核心");
  assert.equal(out[0].ex.length, 5);
});
test("cleanWorkouts: bad input", () => {
  for (const v of [null, undefined, "x", 3, {}, [], [{ id: "rest", name: "休息" }]]) assert.equal(cleanWorkouts(v), null, JSON.stringify(v));
  const out = cleanWorkouts([{ id: "a b", name: "x" }, { id: "Y", name: "" }, { id: "Z", name: "瑜伽", min: "abc", ex: [{ name: "x" }] }, { id: "Z", name: "dup" }, "junk", { id: "__proto__", name: "p" }]);
  assert.deepEqual(out.map((t) => t.id), ["Z", "rest"], "invalid ids, empty names, duplicates dropped; rest added");
  assert.equal(out[0].min, 0); assert.deepEqual(out[0].ex, [], "exercises only on strength types");
});
test("cleanWorkouts: limits, rename drops full, rest can't be deleted", () => {
  const long = "超".repeat(50);
  const out = cleanWorkouts([{ id: "A", name: "上半身" + long, min: 9999, strength: true, ex: Array.from({ length: 30 }, (_, i) => ({ name: "動作" + i + long, target: long, note: long })) },
    { id: "rest", name: "放假", off: true, strength: true, min: 40 }]);
  assert.equal(out[0].name.length, WK_LIMITS.name); assert.equal(out[0].min, WK_LIMITS.min); assert.equal(out[0].full, undefined);
  assert.equal(out[0].ex.length, WK_LIMITS.ex); assert.ok(out[0].ex.every((e) => e.name.length <= WK_LIMITS.exName && e.target.length <= WK_LIMITS.target && e.note.length <= WK_LIMITS.note));
  assert.deepEqual(out[1], { id: "rest", name: "放假", min: 0, strength: false, ex: [] });
  const many = Array.from({ length: 13 }, (_, i) => ({ id: "c" + i, name: "t" + i }));
  assert.equal(cleanWorkouts(many), null, "more than the limit of live types");
  assert.ok(cleanWorkouts([...many.slice(0, 11), { id: "c99", name: "old", off: true }]), "deleted rows don't count");
});
test("workoutProblems", () => {
  assert.deepEqual(workoutProblems(DEFAULT_WORKOUTS), []);
  assert.match(workoutProblems([{ id: "A", name: " " }, { id: "rest", name: "休息" }]).join(), /沒有名稱/);
  assert.match(workoutProblems([{ id: "A", name: "x" }, { id: "B", name: "x" }]).join(), /重複/);
  assert.match(workoutProblems([{ id: "A", name: "x", strength: true, ex: [{ name: "深蹲" }, { name: "深蹲" }] }]).join(), /深蹲」重複/);
  assert.match(workoutProblems([{ id: "A", name: "x", off: true }, { id: "rest", name: "休息" }]).join(), /至少/);
});
test("cleanWeekPlan: deleted or unknown types become rest", () => {
  const list = cleanWorkouts(DEFAULT_WORKOUTS.map((t) => (t.id === "B" ? { ...t, off: true } : t)));
  assert.deepEqual(cleanWeekPlan(null, list, PLAN), ["rest", "A", "stretch", "rest", "rest", "A", "cardio"]);
  assert.deepEqual(cleanWeekPlan(["B", "x", "A"], list, PLAN), ["rest", "A", "A", "rest", "rest", "A", "cardio"]);
});
