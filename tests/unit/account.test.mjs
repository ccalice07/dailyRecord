import test from "node:test";
import assert from "node:assert/strict";
import { fakeAccount, isAccount } from "../../js/lib/account.js";
import { isCollection } from "../../js/lib/collection.js";

const kvStore = () => { const m = new Map(); return { get: (k) => m.get(k) ?? null, set: (k, v) => m.set(k, v), remove: (k) => m.delete(k), keys: () => [...m.keys()] }; };
const nextUser = (a) => new Promise((r) => { const un = a.onChange((u) => { un(); r(u); }); });
test("fakeAccount: sign up, out, in, errors with Firebase's codes", async () => {
  const kv = kvStore(), a = fakeAccount(kv);
  assert.ok(isAccount(a)); assert.equal(await nextUser(a), null);
  await assert.rejects(a.signUpEmail("a@b.co", "123"), { code: "auth/weak-password" });
  await assert.rejects(a.signUpEmail("nope", "123456"), { code: "auth/invalid-email" });
  const u = await a.signUpEmail("A@b.co", "123456"); assert.equal(u.email, "a@b.co");
  await assert.rejects(a.signUpEmail("a@b.co", "123456"), { code: "auth/email-already-in-use" });
  await a.signOut(); assert.equal(await nextUser(a), null);
  await assert.rejects(a.signInEmail("a@b.co", "wrong1"), { code: "auth/wrong-password" });
  await assert.rejects(a.signInEmail("x@b.co", "123456"), { code: "auth/user-not-found" });
  assert.equal((await a.signInEmail("a@b.co", "123456")).uid, u.uid);
  assert.equal((await nextUser(fakeAccount(kv))).uid, u.uid, "survives a reload");
});
test("fakeAccount: each user has their own collection; delete removes the sign-in", async () => {
  const kv = kvStore(), a = fakeAccount(kv);
  const u = await a.signUpEmail("a@b.co", "123456");
  const c = a.collection(u.uid); assert.ok(isCollection(c));
  await c.doc("2026-12-27").set({ water: 2 });
  assert.equal((await a.collection("someone-else").doc("2026-12-27").get()).exists, false);
  await a.deleteAccount(); assert.equal(await nextUser(a), null);
  await assert.rejects(a.signInEmail("a@b.co", "123456"), { code: "auth/user-not-found" });
});
test("deleteAllRecords: every day and settings document, nothing of another account", async () => {
  const { deleteAllRecords, storageKV } = await import("../../js/lib/account.js");
  const m = new Map(), storage = { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) };
  Object.defineProperty(storage, "keysForTest", { value: () => [...m.keys()] });
  const kv = { ...storageKV(storage, "t."), keys: () => [...m.keys()].filter((k) => k.startsWith("t.")).map((k) => k.slice(2)) };
  const a = fakeAccount(kv), mine = a.collection("u1"), other = a.collection("u2");
  await mine.doc("2026-12-20").set({ date: "2026-12-20" }); await mine.doc("_profile").set({ sex: "f" }); await mine.doc("_inbody").set({ entries: [] });
  await other.doc("2026-12-20").set({ date: "2026-12-20" });
  await deleteAllRecords(mine);
  for (const id of ["2026-12-20", "_profile", "_inbody"]) assert.equal((await mine.doc(id).get()).exists, false, id);
  assert.equal((await other.doc("2026-12-20").get()).exists, true);
});
