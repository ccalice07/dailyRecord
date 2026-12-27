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

// The settings documents next to the days ("_" + name). Days have a date field; these don't, so a query by date
// never returns them and they are listed here instead.
export const META_NAMES = ["profile", "advice", "workoutAdvice", "reports", "inbody", "schema", "state"];
// Deletes every record of one account: all days (by date) and every settings document. extra: more ids to delete
// (days the page holds that the query may not have returned yet). Returns how many documents were deleted.
export async function deleteAllRecords(col, extra = []) {
  const snap = await col.orderBy("date", "asc").get();
  const ids = new Set([...snap.docs.map((d) => d.id), ...extra, ...META_NAMES.map((n) => "_" + n)]);
  for (const id of ids) await col.doc(id).delete();
  return ids.size;
}

// Firebase's sign-in error codes in plain Chinese (the app's sign-in dialog and delete-account.html).
const AUTH_ERR = {
  "auth/invalid-email": "Email 格式不對", "auth/missing-email": "請輸入 Email",
  "auth/user-not-found": "找不到這個帳號，第一次用請按「註冊」", "auth/wrong-password": "密碼不對",
  "auth/invalid-credential": "Email 或密碼不對", "auth/invalid-login-credentials": "Email 或密碼不對",
  "auth/email-already-in-use": "這個 Email 已經註冊過，請直接登入", "auth/weak-password": "密碼至少要 6 個字",
  "auth/missing-password": "請輸入密碼", "auth/too-many-requests": "嘗試太多次，請稍後再試",
  "auth/network-request-failed": "連不上網路，請檢查網路後再試", "auth/popup-closed-by-user": "登入視窗被關掉了，請再試一次",
  "auth/unauthorized-domain": "這個網址還沒加進 Firebase 的授權網域（README 有步驟）",
  "auth/operation-not-allowed": "這種登入方式還沒在 Firebase 啟用（README 有步驟）",
  "auth/requires-recent-login": "為了安全，請先登出再登入一次，然後再刪除帳號",
  "auth/user-disabled": "這個帳號已被停用",
  "auth/native-google-failed": "Google 登入沒有成功，請再試一次；一直這樣的話，可能是 App 的 Firebase 設定還沒完成（README「Android App」）",
};
export const authErrText = (e, fallback) => (e && AUTH_ERR[e.code]) || fallback || "沒有成功，請稍後再試";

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
// A key-value store (the shape keyValueCollection takes) over a Web Storage object, under a prefix: the stand-in
// account of the end-to-end tests keeps its users and records in localStorage this way.
export const storageKV = (storage, prefix) => ({
  get: (k) => storage.getItem(prefix + k), set: (k, v) => storage.setItem(prefix + k, v), remove: (k) => storage.removeItem(prefix + k),
  keys: () => Object.keys(storage).filter((k) => k.startsWith(prefix)).map((k) => k.slice(prefix.length)),
});
export const isAccount = (a) => !!a && ["onChange", "signInGoogle", "signInEmail", "signUpEmail", "resetPassword", "signOut", "deleteAccount", "collection"].every((k) => typeof a[k] === "function");
