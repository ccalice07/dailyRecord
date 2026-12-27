// 健康日誌 — startup: local or claude.ai storage, live sync.
// Loaded by index.html as a classic script; all files share one global scope.
// ---------- boot ----------
applyTheme(); startI18n();
// AI runs through claude.ai only (for now): elsewhere its buttons are hidden (.ai-only, css/app.css).
const testAI = window.__testAI && /^(127\.0\.0\.1|localhost)$/.test(location.hostname); // tests/helpers.js
if (!testAI && (!window.claude || !window.claude.use)) document.documentElement.classList.add("no-ai");
paintDate(); $("m-type").value = guessMeal(); loadDraft();
{ let p = "home"; try { p = localStorage.getItem("dailyRecord.page") || (localStorage.getItem("dailyRecord.tab") === "hist" ? "hist" : "home"); } catch (e) { /* storage blocked: start on home */ } show(p, true); }
window.addEventListener("beforeunload", (e) => { if (!dirty) return; flushSave(); if (saveFailed) { e.preventDefault(); e.returnValue = ""; } });

function useLocal(reason) {
  mode = "local";
  if (lockOn() && !lockKey) { askUnlock(() => useLocal(reason)); return; } // PIN lock (js/lock.js): nothing loads before it
  loadLocal(); $("localnote").hidden = localNoteSeen();
  $("status").textContent = reason; loadDraft(); renderHistory(); markReady();
}
readHash();
// In-app browsers (LINE, Facebook, Instagram, WeChat…) often block the claude.ai sign-in, photo picking and
// copying, which looks like buttons doing nothing. Say so once per session, with how to open a real browser.
{
  const ua = navigator.userAgent, app = / Line\//i.test(ua) ? "LINE" : /FBAN|FBAV|FB_IAB/.test(ua) ? "Facebook" : /Instagram/.test(ua) ? "Instagram" : /MicroMessenger/i.test(ua) ? "微信" : "";
  let seen = false; try { seen = !!sessionStorage.getItem("dailyRecord.inappSeen"); } catch (e) { /* storage blocked */ }
  if (app && !seen) {
    $("inapp-text").textContent = "你正在 " + app + " 裡打開，登入、拍照和複製可能沒反應。請點右上角「⋯」選「用瀏覽器開啟」（Android 選 Chrome）。";
    $("inapp").hidden = false;
  }
  $("inapp-x").addEventListener("click", () => { $("inapp").hidden = true; try { sessionStorage.setItem("dailyRecord.inappSeen", "1"); } catch (e) { /* storage blocked */ } });
}
// Every script ran: the startup guard in index.html stops waiting. (Data may still be loading.)
window.__appReady = true;
// Installable PWA on a self-hosted copy (GitHub Pages…): register the service worker. Skipped inside claude.ai
// and other frames (the sandbox refuses it) and on file:// or http (it needs a secure origin).
// Not in the Android app either (Capacitor): it is installed, its files are already on the phone.
const nativeApp = !!(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform());
if ("serviceWorker" in navigator && window.isSecureContext && window.top === window && location.protocol !== "file:" && !nativeApp) {
  navigator.serviceWorker.register("sw.js").catch((e) => reportError("serviceWorker", e));
}

// 示範模式 (#demo, #demo-m for the male version): an in-memory collection filled with demo data
// (js/lib/demo.js). Everything works, nothing is saved, and the real account is never opened.
const DEMO = isDemo(location.hash), DEMO_FEMALE = location.hash !== "#demo-m";
if (DEMO) {
  document.documentElement.classList.add("demo"); $("demobar").hidden = false;
  try { history.replaceState(null, "", location.pathname + location.search); } catch (e) { /* hash stays */ }
}
$("demo-exit").addEventListener("click", () => { location.hash = ""; location.reload(); });
$("demo-go").addEventListener("click", () => { location.hash = "demo"; location.reload(); });

// Synced mode on any Collection (js/lib/collection.js): the claude.ai account, or a backend plugged in with
// window.healthJournalBackend. Live view of the latest DAY_LIMIT days; the rest of the app only uses `col`.
function startSync(collection, syncedText) {
  mode = "db"; col = collection;
  $("status").textContent = "讀取紀錄中…";
  let timer = setTimeout(() => { $("status").textContent = "暫時連不上，資料可能不是最新"; }, 10000);
  let firstSnap = true;
  col.orderBy("date", "desc").limit(DAY_LIMIT).onSnapshot((snap) => {
    // Incremental: only days whose updatedAt changed are replaced (applySnapshot in js/lib/sync.js).
    // Nothing changed (e.g. the echo of our own save) → no redraw; the form reloads only if the open day changed.
    const changed = applySnapshot(days, snap.docs.filter((d) => d.exists && d.id[0] !== "_").map((d) => [d.id, d.data()]));
    if (!snap.metadata.fromCache) { clearTimeout(timer); $("status").textContent = syncedText; }
    if (firstSnap || changed.size) {
      if (firstSnap || changed.has(cur)) { if (!dirty && !saving) loadDraft(); else paintSave(); }
      renderHistory();
    }
    firstSnap = false;
    if (!snap.metadata.fromCache) markReady();
  }, (e) => {
    clearTimeout(timer);
    $("status").textContent = e.code === "revoked" ? "無法存取紀錄" : "同步中斷，請重新開啟頁面";
  });
}
(async () => {
  if (DEMO) {
    const female = DEMO_FEMALE;
    let smp = null; try { smp = window.claude && window.claude.use ? await window.claude.use("sample") : null; } catch (e) { reportError("demoSample", e); }
    sample = smp; if (!dirty) paintMeals(); initPhoto();
    mode = "db"; col = memoryCollection({ ...demoDays(ymd(new Date()), female), ...demoMeta(female) });
    $("status").textContent = "示範模式：資料不會儲存";
    col.orderBy("date", "desc").limit(DAY_LIMIT).onSnapshot((snap) => {
      applySnapshot(days, snap.docs.filter((d) => d.id[0] !== "_").map((d) => [d.id, d.data()]));
      if (!dirty && !saving) loadDraft(); else paintSave();
      renderHistory(); markReady();
    });
    return;
  }
  // Another backend (README「換成自己的後端」): a script loaded before this one sets
  // window.healthJournalBackend = { name, collection } with a Collection (js/lib/collection.js).
  const ext = window.healthJournalBackend;
  if (ext && isCollection(ext.collection)) { startSync(ext.collection, "已同步到" + (ext.name || "你的帳號")); return; }
  if (ext) reportError("backend", new Error("healthJournalBackend.collection is not a Collection"), "自訂後端設定不完整，改存在這支手機");
  // Off claude.ai: 訪客試用 and sign-in when a Firebase project is set up (js/signin.js), else this phone only.
  if (!window.claude || !window.claude.use) { if (!(await startAccount())) useLocal("只存在本機"); return; }
  const [db, user, smp] = await Promise.all([window.claude.use("db"), window.claude.use("user"), window.claude.use("sample")]);
  sample = smp; if (!dirty) paintMeals(); initPhoto();
  const uid = user ? await user.id() : null;
  if (!db || !uid) { useLocal("只存在本機"); return; }
  // Visitors opening a shared link can read but not write the store: keep their journal on this phone instead.
  let canWrite = null; try { canWrite = await user.can("data.write"); } catch (e) { reportError("canWrite", e); }
  if (canWrite === false) {
    $("localnote-t").textContent = "你是用分享連結開啟的，紀錄只存在這支手機的瀏覽器裡，別人看不到。清除 Safari 的網站資料會一起清掉。";
    useLocal("存在這支手機"); return;
  }
  startSync(db.collection("data/users/" + uid), "已同步到你的帳號");
})();
