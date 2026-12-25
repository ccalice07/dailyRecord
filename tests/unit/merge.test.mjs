import test from "node:test";
import assert from "node:assert/strict";
import { merge3 } from "../../js/lib/merge.js";
import { cleanDay } from "../../js/lib/validate.js";

const base = { water: 2, meals: [{ food: "蛋餅" }], health: { mood: 3, symptoms: [] } };
test("untouched side takes the other side", () => {
  const remote = { ...base, water: 5 };
  assert.deepEqual(merge3(base, base, remote), remote);
});
test("both sides changed different fields", () => {
  const local = { ...base, health: { mood: 4, symptoms: [] } };
  const remote = { ...base, water: 5, meals: [{ food: "蛋餅" }, { food: "牛肉麵" }] };
  assert.deepEqual(merge3(base, local, remote), { water: 5, meals: [{ food: "蛋餅" }, { food: "牛肉麵" }], health: { mood: 4, symptoms: [] } });
});
test("arrays: local delete and local add both survive a remote add", () => {
  const local = { ...base, meals: [{ food: "粥" }] };                       // deleted 蛋餅, added 粥
  const remote = { ...base, meals: [{ food: "蛋餅" }, { food: "牛肉麵" }] };   // added 牛肉麵
  assert.deepEqual(merge3(base, local, remote).meals, [{ food: "牛肉麵" }, { food: "粥" }]);
});
test("same field changed on both: this device wins", () => {
  assert.equal(merge3(base, { ...base, water: 3 }, { ...base, water: 7 }).water, 3);
});
test("field deleted locally stays deleted unless remote changed it", () => {
  const { water, ...noWater } = base;
  assert.equal("water" in merge3(base, noWater, base), false);
});
test("cleanDay drops bad types, keeps good ones, blocks __proto__", () => {
  const r = cleanDay(JSON.parse('{"water":"x","sleep":{"bed":"23:00","wake":"7am"},"health":{"mood":2,"__proto__":{"polluted":1}}}'));
  assert.deepEqual(r.rec, { sleep: { bed: "23:00" }, health: { mood: 2 } });
  assert.equal({}.polluted, undefined);
  assert.equal(cleanDay("nope"), null);
  assert.equal(cleanDay({ water: "x" }), null);
  assert.equal(cleanDay({ health: { note: "x".repeat(70000) } }), null);
});
