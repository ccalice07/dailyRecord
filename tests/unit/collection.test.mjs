// The storage contract (js/lib/collection.js), run against both implementations.
import test from "node:test";
import assert from "node:assert/strict";
import { memoryCollection, keyValueCollection, isCollection } from "../../js/lib/collection.js";

const kvStore = () => { const m = new Map(); return { m, get: (k) => m.get(k) ?? null, set: (k, v) => m.set(k, v), remove: (k) => m.delete(k), keys: () => [...m.keys()] }; };
const next = (c, q) => new Promise((r) => { const un = q.onSnapshot((s) => { un(); r(s); }); });
for (const [name, make] of [["memoryCollection", (init) => memoryCollection(init)], ["keyValueCollection", (init) => { const kv = kvStore(); for (const [k, v] of Object.entries(init)) kv.set("hj." + k, JSON.stringify(v)); return keyValueCollection(kv); }]]) {
  test(name + ": doc get / set / delete, copies not references", async () => {
    const c = make({ "2026-12-24": { date: "2026-12-24", water: 2 } });
    assert.ok(isCollection(c));
    const d = await c.doc("2026-12-24").get(); assert.ok(d.exists); assert.equal(d.data().water, 2);
    d.data().water = 99; assert.equal((await c.doc("2026-12-24").get()).data().water, 2);
    await c.doc("2026-12-25").set({ date: "2026-12-25", water: 5 });
    await c.doc("2026-12-24").delete();
    assert.equal((await c.doc("2026-12-24").get()).exists, false);
    assert.equal((await c.doc("2026-12-25").get()).data().water, 5);
  });
  test(name + ": orderBy / limit / onSnapshot (limit counts days, settings always included)", async () => {
    const c = make({ "2026-12-20": {}, "2026-12-21": {}, "2026-12-22": {}, _profile: { sex: "f" } });
    const s = await c.orderBy("date", "desc").limit(2).get();
    assert.deepEqual(s.docs.map((x) => x.id), ["2026-12-22", "2026-12-21", "_profile"]);
    assert.deepEqual((await c.orderBy("date", "asc").get()).docs.map((x) => x.id).slice(0, 3), ["2026-12-20", "2026-12-21", "2026-12-22"]);
    const q = c.orderBy("date", "desc").limit(10);
    const first = await next(c, q); assert.equal(first.docs.length, 4);
    const after = new Promise((r) => { let n = 0; const un = q.onSnapshot((snap) => { if (++n === 2) { un(); r(snap); } }); });
    await c.doc("2026-12-23").set({ water: 1 });
    assert.equal((await after).docs[0].id, "2026-12-23");
  });
}
test("keyValueCollection persists to the store under its prefix", async () => {
  const kv = kvStore(); const c = keyValueCollection(kv);
  await c.doc("_profile").set({ sex: "m" }); await c.doc("2026-12-25").set({ water: 3 });
  assert.equal(JSON.parse(kv.get("hj._profile")).sex, "m");
  const again = keyValueCollection(kv);
  assert.equal((await again.doc("2026-12-25").get()).data().water, 3);
  await again.doc("2026-12-25").delete(); assert.equal(kv.get("hj.2026-12-25"), null);
});
test("isCollection rejects something else", () => { assert.equal(isCollection({}), false); assert.equal(isCollection(null), false); });
