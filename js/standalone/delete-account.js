// 健康日誌 — delete-account.html: sign in, type 刪除, and the account and all its records are deleted
// (deleteAllRecords, then the account itself). Uses the same account contract as the app (js/lib/account.js).
import { fakeAccount, storageKV, deleteAllRecords, authErrText } from "../lib/account.js";

const $ = (id) => document.getElementById(id);
const msg = (t) => { $("da-msg").hidden = !t; $("da-msg").textContent = t || ""; };
const showOnly = (id) => { for (const s of ["da-none", "da-in", "da-who", "da-done"]) $(s).hidden = s !== id; };

async function loadAccount() {
  // End-to-end tests only (tests/deleteaccount.test.js): the stand-in account, never on a real host.
  if (window.__testAccount && /^(127\.0\.0\.1|localhost)$/.test(location.hostname)) return fakeAccount(storageKV(localStorage, "hjTestAccount."));
  const cfg = window.healthJournalFirebase;
  if (!cfg || !cfg.apiKey || !cfg.projectId) return null;
  return (await import("../firebase/account.js")).firebaseAccount(cfg);
}

let acct = null, user = null, deleted = false;
function paint() {
  if (deleted) { showOnly("da-done"); return; }
  if (!user) { showOnly("da-in"); return; }
  $("da-email-t").textContent = "要刪除的帳號：" + (user.email || user.uid);
  $("da-word").value = ""; $("da-del").disabled = true; showOnly("da-who");
}
// Runs one action with the buttons disabled; fn may return a message to show when it worked.
async function run(fn, wait, failed) {
  const btns = document.querySelectorAll("button"); btns.forEach((b) => { b.disabled = true; }); msg(wait);
  try { msg((await fn()) || ""); } catch (e) { msg(e && e.code === "auth/native-cancelled" ? "" : authErrText(e, failed)); }
  btns.forEach((b) => { b.disabled = false; }); $("da-del").disabled = $("da-word").value.trim() !== "刪除";
}

(async () => {
  try { acct = await loadAccount(); } catch (e) { msg("載入失敗，請檢查網路後重新整理"); return; }
  if (!acct) { showOnly("da-none"); return; }
  let first = true;
  acct.onChange(async (u) => {
    // Firebase deletes an account only shortly after signing in: an old sign-in is asked to sign in again.
    if (first && u && acct.signedInRecently && !acct.signedInRecently()) { first = false; await acct.signOut(); return; }
    first = false; user = u; paint();
  });
})();

$("da-google").addEventListener("click", () => run(() => acct.signInGoogle(), "開啟 Google 登入…"));
$("da-form").addEventListener("submit", (e) => {
  e.preventDefault();
  const email = $("da-email").value.trim(), pw = $("da-pw").value;
  if (!email || !pw) { msg("請輸入 Email 和密碼"); return; }
  run(() => acct.signInEmail(email, pw), "登入中…");
});
$("da-reset").addEventListener("click", () => {
  const email = $("da-email").value.trim();
  if (!email) { msg("請先輸入 Email，再按「忘記密碼」"); return; }
  run(async () => { await acct.resetPassword(email); return "已寄出重設密碼的信，請到信箱收信"; }, "寄送中…");
});
$("da-word").addEventListener("input", () => { $("da-del").disabled = $("da-word").value.trim() !== "刪除"; });
$("da-out").addEventListener("click", () => run(() => acct.signOut(), "登出中…"));
$("da-del").addEventListener("click", () => run(async () => {
  const uid = user.uid;
  await deleteAllRecords(acct.collection(uid));
  await acct.deleteAccount();
  try { localStorage.removeItem("dailyRecord.imported." + uid); } catch (e) { /* nothing to forget */ }
  deleted = true; paint();
}, "刪除中…", "刪除到一半失敗，請檢查網路後重新整理再試一次（已刪除的不會回來）"));
