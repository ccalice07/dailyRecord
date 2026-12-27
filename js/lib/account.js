// 健康日誌 — the account contract (sign-in on the self-hosted copy; js/account-firebase.js implements it):
//
//   acct.onChange(cb)               cb(user | null) now and on every sign-in / sign-out; user = { uid, email }
//   acct.signInGoogle()             → Promise<user>
//   acct.signInEmail(email, pw)     → Promise<user>    errors carry Firebase's codes (auth/wrong-password …)
//   acct.signUpEmail(email, pw)     → Promise<user>
//   acct.resetPassword(email)       → Promise           sends the reset mail
//   acct.signOut()                  → Promise
//   acct.deleteAccount()            → Promise           the sign-in itself; the records are deleted before
//   acct.collection(uid)            → Collection (js/lib/collection.js) of that user's records
//
// fakeAccount below implements it on a key-value store, for the end-to-end tests (no network).
// Pure: tested in tests/unit/account.test.mjs.
import { keyValueCollection } from "./collection.js";

const err = (code) => Object.assign(new Error(code), { code });
export function fakeAccount(kv) {
  const read = (k, d) => { try { return JSON.parse(kv.get(k)) ?? d; } catch (e) { return d; } };
  const write = (k, v) => v == null ? kv.remove(k) : kv.set(k, JSON.stringify(v));
  const subs = new Set(), current = () => read("acct.user", null);
  const tell = () => { const u = current(); subs.forEach((cb) => setTimeout(() => cb(u), 0)); return u; };
  const signIn = (u) => { write("acct.user", u); return tell(); };
  return {
    onChange(cb) { subs.add(cb); setTimeout(() => cb(current()), 0); return () => subs.delete(cb); },
    async signInGoogle() { return signIn({ uid: "google-1", email: "tester@gmail.example" }); },
    async signInEmail(email, pw) {
      const u = read("acct.users", {})[String(email).toLowerCase()];
      if (!u) throw err("auth/user-not-found");
      if (u.pw !== pw) throw err("auth/wrong-password");
      return signIn({ uid: u.uid, email: String(email).toLowerCase() });
    },
    async signUpEmail(email, pw) {
      email = String(email).toLowerCase();
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw err("auth/invalid-email");
      if (String(pw).length < 6) throw err("auth/weak-password");
      const users = read("acct.users", {});
      if (users[email]) throw err("auth/email-already-in-use");
      users[email] = { pw, uid: "email-" + Object.keys(users).length }; write("acct.users", users);
      return signIn({ uid: users[email].uid, email });
    },
    async resetPassword(email) { if (!read("acct.users", {})[String(email).toLowerCase()]) throw err("auth/user-not-found"); },
    async signOut() { signIn(null); },
    async deleteAccount() {
      const u = current(); if (!u) throw err("auth/no-current-user");
      const users = read("acct.users", {}); for (const e of Object.keys(users)) if (users[e].uid === u.uid) delete users[e];
      write("acct.users", users); signIn(null);
    },
    collection: (uid) => keyValueCollection(kv, "acct." + uid + "."),
  };
}
export const isAccount = (a) => !!a && ["onChange", "signInGoogle", "signInEmail", "signUpEmail", "resetPassword", "signOut", "deleteAccount", "collection"].every((k) => typeof a[k] === "function");
