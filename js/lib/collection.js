// 健康日誌 — the storage contract ("Collection"). Everything the app does in its synced mode (mode "db": the
// claude.ai account, the demo, or another backend) goes through this shape, which is the part of claude.ai's
// db.collection() the app uses:
//
//   col.doc(id).get()            → Promise<{ exists: boolean, data(): object }>
//   col.doc(id).set(obj)         → Promise   (replace the whole document)
//   col.doc(id).delete()         → Promise
//   col.orderBy("date", dir)     → query: .limit(n), .get() → Promise<{ docs }>, .onSnapshot(cb, onError) → unsubscribe
//   snapshot: { docs: [{ id, exists, data() }], metadata: { fromCache: boolean } }
//
// Ids: "YYYY-MM-DD" for days, "_name" for settings (profile, reports…). Documents are plain JSON.
// To run the app on another backend (e.g. Supabase or your own API), implement these five calls and load a
// script before js/boot.js that sets window.healthJournalBackend = { name, collection } (see README).
// keyValueCollection below is a complete example on top of any synchronous key-value store.
// Pure: tested in tests/unit/collection.test.mjs.
const copy = (v) => v == null ? v : JSON.parse(JSON.stringify(v));

// The common part: documents in a Map-like `docs` (get/has/set/delete/keys), live queries notified on change.
function makeCollection(docs, { persist = () => {}, remove = () => {} } = {}) {
  const subs = new Set();
  const snapOf = (dir, n) => {
    let ids = [...docs.keys()].sort(); if (dir === "desc") ids.reverse();
    if (n != null) ids = ids.filter((id) => id[0] !== "_").slice(0, n).concat(ids.filter((id) => id[0] === "_")); // limit counts days
    return { metadata: { fromCache: false }, docs: ids.map((id) => ({ id, exists: true, data: () => copy(docs.get(id)) })) };
  };
  const notify = () => setTimeout(() => subs.forEach((s) => s.cb(snapOf(s.dir, s.n))), 0);
  const query = (dir = "desc", n = null) => ({
    orderBy: (field, d) => query(d || "asc", n),
    limit: (m) => query(dir, m),
    get: async () => snapOf(dir, n),
    onSnapshot: (cb) => { const s = { cb, dir, n }; subs.add(s); setTimeout(() => cb(snapOf(dir, n)), 0); return () => subs.delete(s); },
  });
  return {
    ...query(),
    doc: (id) => ({
      get: async () => ({ exists: docs.has(id), data: () => copy(docs.get(id)) }),
      set: async (v) => { docs.set(id, copy(v)); persist(id, docs.get(id)); notify(); },
      delete: async () => { docs.delete(id); remove(id); notify(); },
    }),
  };
}
// In memory only (示範模式, tests).
export function memoryCollection(initial = {}) { return makeCollection(new Map(Object.entries(copy(initial)))); }
// On a synchronous key-value store kv = { get(k), set(k, v), remove(k), keys() } (strings), under `prefix`.
export function keyValueCollection(kv, prefix = "hj.") {
  const docs = new Map();
  for (const k of kv.keys()) if (k.startsWith(prefix)) { try { docs.set(k.slice(prefix.length), JSON.parse(kv.get(k))); } catch (e) { /* skip a damaged entry */ } }
  return makeCollection(docs, { persist: (id, v) => kv.set(prefix + id, JSON.stringify(v)), remove: (id) => kv.remove(prefix + id) });
}
// True when obj has every call of the contract (a backend can be checked before the app uses it).
export const isCollection = (c) => !!c && typeof c.doc === "function" && typeof c.orderBy === "function" &&
  ["get", "set", "delete"].every((m) => typeof c.doc("_probe")[m] === "function") &&
  ["limit", "get", "onSnapshot"].every((m) => typeof c.orderBy("date", "desc")[m] === "function");
