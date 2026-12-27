// 健康日誌 — 訪客試用 and 登入／註冊 on the self-hosted copy (GitHub Pages, the home-screen app). Only with a
// Firebase project in js/firebase-config.js (README「帳號（Firebase）設定」); without one, and on claude.ai, nothing
// here runs and the app works on this phone with no limit.
//   Guest: records on this phone (local mode), free for TRIAL_DAYS (js/lib/trial.js), then read-only: past
//   records, 週報, backup, CSV and 刪除全部資料 still work, new records wait for signing in.
//   Signed in: the account's records (users/{uid}/days, js/firebase/account.js), synced like claude.ai's.
//   First sign-in: the trial's records can be moved into the account (planImport), once per account.
// Signing in or out reloads the page, so each start is one of the two modes and nothing is half switched.
let acct = null, acctUser = null, trialLeft = null;
const TRIAL_KEY = "dailyRecord.trialStart", IMPORTED = "dailyRecord.imported.";
const lsGet = (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } };
const lsSet = (k, v) => { try { localStorage.setItem(k, v); } catch (e) { reportError("saveAccount", e); } };

async function loadAccount() {
  // End-to-end tests (tests/account.test.js): an account kept in localStorage, never on a real host.
  if (window.__testAccount && /^(127\.0\.0\.1|localhost)$/.test(location.hostname)) {
    const P = "hjTestAccount.";
    return fakeAccount({
      get: (k) => localStorage.getItem(P + k), set: (k, v) => localStorage.setItem(P + k, v), remove: (k) => localStorage.removeItem(P + k),
      keys: () => Object.keys(localStorage).filter((k) => k.startsWith(P)).map((k) => k.slice(P.length)),
    });
  }
  const cfg = window.healthJournalFirebase;
  if (!cfg || !cfg.apiKey || !cfg.projectId) return null;
  return (await import("./firebase/account.js")).firebaseAccount(cfg);
}

// Called by js/boot.js off claude.ai. true: this file started the app (guest or signed in); false: no accounts.
async function startAccount() {
  let a = null;
  try { a = await loadAccount(); } catch (e) { reportError("account", e, "登入功能載入失敗，紀錄先存在這支手機"); return false; }
  if (!a) return false;
  acct = a;
  const user = await new Promise((resolve) => {
    let first = true;
    const slow = setTimeout(() => { if (first) { first = false; resolve(null); } }, 8000); // no answer: start as guest
    a.onChange((u) => {
      if (first) { first = false; clearTimeout(slow); resolve(u); return; }
      if ((u && u.uid) !== (acctUser && acctUser.uid)) flushSave().finally(() => location.reload());
    });
  });
  acctUser = user;
  if (user) {
    startSync(a.collection(user.uid), "已同步到你的帳號");
    paintAccount(); offerImport(user);
    return true;
  }
  paintTrial();
  useLocal(trialOver ? "試用已結束" : "訪客試用");
  paintAccount();
  document.addEventListener("visibilitychange", () => { if (!document.hidden && !acctUser) { const was = trialOver; paintTrial(); if (was !== trialOver) paintAccount(); } });
  return true;
}

// ---------- trial ----------
function paintTrial() {
  const today = ymd(new Date());
  let start = lsGet(TRIAL_KEY);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(start || "")) { start = today; lsSet(TRIAL_KEY, start); }
  const t = trialInfo(start, today);
  trialOver = t.over; trialLeft = t.daysLeft;
  document.documentElement.classList.toggle("trial-over", t.over);
  $("trialover").hidden = !t.over;
  // What adds records: the record pages and the home screen's quick buttons. Reading stays possible elsewhere.
  document.querySelectorAll('#view-day [data-page="sleep"], #view-day [data-page="food"], #view-day [data-page="body"], #water-nudge, #yday, #ib-toggle, #ib-form')
    .forEach((el) => { el.inert = t.over; });
  $("localnote-t").textContent = t.over ? "試用已結束：登入後就能繼續記錄。"
    : "訪客試用：還剩 " + t.daysLeft + " 天。紀錄先存在這支手機，登入後會搬進帳號、換手機也看得到。";
  $("localnote-in").hidden = false;
}
// Writes while the trial is over (a link action like #water, a form that stayed open): refused with a hint.
function trialRefuse() {
  if (!trialOver) return false;
  $("savemsg").textContent = "試用已結束，登入後才能繼續記錄"; $("savebar").hidden = false;
  return true;
}

// ---------- 設定 → 隱私與資料: the account box ----------
const localDayKeys = () => { try { return Object.keys(localStorage).filter((k) => k === LKEY || k.startsWith(DKEY)); } catch (e) { return []; } };
function paintAccount() {
  if (!acct) return;
  $("acct").hidden = false;
  const u = acctUser;
  $("acct-who").textContent = u ? "已登入：" + (u.email || "你的帳號") + "。紀錄存在你的帳號，只有你自己讀得到。"
    : trialOver ? "試用已結束。登入後就能繼續記錄，試用期間的紀錄會一起搬進帳號。"
    : "訪客試用：還剩 " + trialLeft + " 天。登入後紀錄會搬進帳號，換手機也看得到。";
  $("acct-in").hidden = !!u; $("acct-out").hidden = !u; $("acct-del").hidden = !u;
  $("acct-clear").hidden = !(u && localDayKeys().length);
}
const acctMsg = (t) => { const m = $("acct-msg"); m.hidden = !t; m.textContent = t || ""; };
// Two taps for the ones that delete: the first one asks.
function armed(btn, ask) {
  if (btn.dataset.armed) { delete btn.dataset.armed; btn.textContent = btn.dataset.label; return true; }
  btn.dataset.label = btn.textContent; btn.dataset.armed = "1"; btn.textContent = ask;
  setTimeout(() => { if (btn.dataset.armed) { delete btn.dataset.armed; btn.textContent = btn.dataset.label; } }, 6000);
  return false;
}
$("acct-out").addEventListener("click", async () => {
  acctMsg("登出中…");
  try { await flushSave(); await acct.signOut(); } catch (e) { reportError("signOut", e); acctMsg(authErrText(e)); }
});
$("acct-clear").addEventListener("click", () => {
  if (!armed($("acct-clear"), "再按一次清除（帳號裡的紀錄不受影響）")) return;
  try {
    const meta = META_NAMES.map((n) => "dailyRecord._" + n);
    Object.keys(localStorage).filter((k) => k === LKEY || k.startsWith(DKEY) || meta.includes(k)).forEach((k) => localStorage.removeItem(k));
    if (lockOn()) lockForget(); // the PIN lock only guarded these
    acctMsg("已清除這支手機上的試用紀錄");
  } catch (e) { reportError("clearTrial", e); acctMsg("清除失敗，請再試一次"); }
  paintAccount();
});
$("acct-del").addEventListener("click", async () => {
  const btn = $("acct-del");
  if (acct.signedInRecently && !acct.signedInRecently()) { acctMsg("為了安全，請先登出再登入一次，然後再刪除帳號"); return; }
  if (!armed(btn, "再按一次：刪除帳號和全部紀錄，無法復原")) return;
  btn.disabled = true; acctMsg("刪除中…");
  try {
    clearTimeout(autoTimer); dirty = false;
    const snap = await col.orderBy("date", "asc").get();
    const ids = new Set([...snap.docs.map((d) => d.id), ...days.keys(), ...META_NAMES.map((n) => "_" + n)]);
    for (const id of ids) await col.doc(id).delete();
    const uid = acctUser.uid;
    await acct.deleteAccount();
    try { localStorage.removeItem(IMPORTED + uid); } catch (e) { /* nothing to forget */ }
    acctMsg("已刪除帳號和全部紀錄");
  } catch (e) { reportError("deleteAccount", e); acctMsg(authErrText(e, "刪除到一半失敗，請檢查網路後再按一次")); btn.disabled = false; }
});

// ---------- 登入／註冊 ----------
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
};
function authErrText(e, fallback) { return (e && AUTH_ERR[e.code]) || fallback || "沒有成功，請稍後再試"; }
let signinBack = null;
function openSignin() {
  if (!acct) return;
  signinBack = document.activeElement;
  $("signin").hidden = false; $("signin-msg").hidden = true; $("signin-email").focus();
}
function closeSignin() {
  $("signin").hidden = true;
  if (signinBack && signinBack.focus) signinBack.focus({ preventScroll: true });
}
const signinMsg = (t, ok) => { const m = $("signin-msg"); m.hidden = !t; m.textContent = t || ""; m.classList.toggle("bad", !ok); };
async function signinRun(fn, wait) {
  const btns = $("signin").querySelectorAll("button");
  btns.forEach((b) => { b.disabled = true; });
  signinMsg(wait, true);
  try {
    const u = await fn();
    if (u) { signinMsg("登入成功，載入你的紀錄…", true); setTimeout(() => location.reload(), 3000); return; } // the account's onChange reloads sooner
  } catch (e) { if (!(e && e.code === "auth/cancelled-popup-request")) { reportError("signIn", e); signinMsg(authErrText(e)); } }
  btns.forEach((b) => { b.disabled = false; });
}
const signinFields = () => {
  const email = $("signin-email").value.trim(), pw = $("signin-pw").value;
  if (!email) { signinMsg("請輸入 Email"); $("signin-email").focus(); return null; }
  if (!pw) { signinMsg("請輸入密碼"); $("signin-pw").focus(); return null; }
  return [email, pw];
};
["localnote-in", "trialover-in", "acct-in"].forEach((id) => $(id).addEventListener("click", openSignin));
$("signin-x").addEventListener("click", closeSignin);
$("signin").addEventListener("keydown", (e) => { if (e.key === "Escape") closeSignin(); });
$("signin-google").addEventListener("click", () => signinRun(() => acct.signInGoogle(), "開啟 Google 登入…"));
$("signin-form").addEventListener("submit", (e) => {
  e.preventDefault(); const f = signinFields(); if (f) signinRun(() => acct.signInEmail(...f), "登入中…");
});
$("signin-up").addEventListener("click", () => { const f = signinFields(); if (f) signinRun(() => acct.signUpEmail(...f), "註冊中…"); });
$("signin-reset").addEventListener("click", async () => {
  const email = $("signin-email").value.trim();
  if (!email) { signinMsg("請先輸入 Email，再按「忘記密碼」"); $("signin-email").focus(); return; }
  try { await acct.resetPassword(email); signinMsg("已寄出重設密碼的信，請到信箱收信", true); }
  catch (e) { signinMsg(authErrText(e)); }
});

// ---------- 搬進帳號 ----------
function readLocalDays() {
  const out = {};
  try { const old = store.get(LKEY); if (old) Object.assign(out, JSON.parse(old)); } catch (e) { /* unreadable: skipped */ }
  for (const k of store.keys()) if (k.startsWith(DKEY)) { try { out[k.slice(DKEY.length)] = JSON.parse(store.get(k)); } catch (e) { /* skipped */ } }
  return out;
}
function offerImport(user) {
  const n = localDayKeys().length;
  if (lsGet(IMPORTED + user.uid) || !n) return;
  const locked = lockOn() && !lockKey;
  $("import-t").textContent = "這支手機上有試用期間的紀錄，要搬進帳號嗎？只會補上帳號裡沒有的天、或更新手機上改得比較新的天，不會蓋掉帳號裡比較新的紀錄。手機上這份會保留，之後可以在「設定 → 隱私與資料」清除。" +
    (locked ? "（試用紀錄有 PIN 鎖，搬之前要先輸入 PIN）" : "");
  $("import-msg").hidden = true; $("import").hidden = false; $("import-yes").focus();
  $("import-no").onclick = () => { lsSet(IMPORTED + user.uid, "no"); $("import").hidden = true; };
  $("import-yes").onclick = () => {
    if (lockOn() && !lockKey) { $("import").hidden = true; askUnlock(() => { $("import").hidden = false; runImport(user); }); return; }
    runImport(user);
  };
}
async function runImport(user) {
  const msg = $("import-msg"), btns = [$("import-yes"), $("import-no")];
  btns.forEach((b) => { b.disabled = true; }); msg.hidden = false; msg.textContent = "搬移中…";
  try {
    const snap = await col.orderBy("date", "asc").get();
    const remote = {}; snap.docs.forEach((d) => { if (d.exists && d.id[0] !== "_") remote[d.id] = d.data(); });
    const plan = planImport(readLocalDays(), remote);
    for (const [k, rec] of plan.write) await col.doc(k).set(rec);
    // Settings and InBody only when the account has none yet, as 從備份還原 does.
    for (const name of ["profile", "inbody"]) {
      let v = null; try { v = JSON.parse(store.get("dailyRecord._" + name) || "null"); } catch (e) { /* unreadable */ }
      if (v && !(await col.doc("_" + name).get()).exists) await col.doc("_" + name).set(v);
    }
    lsSet(IMPORTED + user.uid, "done");
    msg.textContent = "已搬進 " + plan.write.length + " 天" + (plan.skipped ? "，" + plan.skipped + " 天帳號裡的比較新、保留帳號的" : "") + (plan.bad.length ? "，" + plan.bad.length + " 天格式不對沒有搬" : "");
    setTimeout(() => location.reload(), 1500); // reloads the settings that came along
  } catch (e) {
    reportError("import", e); msg.textContent = "搬到一半失敗，請檢查網路後再按一次（已搬的不會重複）";
    btns.forEach((b) => { b.disabled = false; });
  }
}
