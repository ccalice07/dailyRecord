// 健康日誌 — startup: local or claude.ai storage, live sync.
// Loaded by index.html as a classic script; all files share one global scope.
// ---------- boot ----------
applyTheme();
paintDate(); $("m-type").value = guessMeal(); loadDraft();
{ let p = "home"; try { p = localStorage.getItem("dailyRecord.page") || (localStorage.getItem("dailyRecord.tab") === "hist" ? "hist" : "home"); } catch (e) {} show(p, true); }
window.addEventListener("beforeunload", (e) => { if (!dirty) return; flushSave(); if (saveFailed) { e.preventDefault(); e.returnValue = ""; } });

function useLocal(reason) {
  mode = "local"; loadLocal(); $("localnote").hidden = false;
  $("status").textContent = reason; loadDraft(); renderHistory(); markReady();
}
readHash();

(async () => {
  if (!window.claude || !window.claude.use) { useLocal("只存在本機"); return; }
  const [db, user, smp] = await Promise.all([window.claude.use("db"), window.claude.use("user"), window.claude.use("sample")]);
  sample = smp; if (!dirty) paintMeals(); initPhoto();
  const uid = user ? await user.id() : null;
  if (!db || !uid) { useLocal("只存在本機"); return; }
  // Visitors opening a shared link can read but not write the store: keep their journal on this phone instead.
  let canWrite = null; try { canWrite = await user.can("data.write"); } catch (e) {}
  if (canWrite === false) {
    $("localnote").textContent = "你是用分享連結開啟的，紀錄只存在這支手機的瀏覽器裡，別人看不到。清除 Safari 的網站資料會一起清掉。";
    useLocal("存在這支手機"); return;
  }
  mode = "db"; col = db.collection("data/users/" + uid);
  $("status").textContent = "讀取紀錄中…";
  let timer = setTimeout(() => { $("status").textContent = "暫時連不上，資料可能不是最新"; }, 10000);
  col.orderBy("date", "desc").limit(DAY_LIMIT).onSnapshot((snap) => {
    days.clear(); snap.docs.forEach((d) => { if (d.exists && d.id[0] !== "_") days.set(d.id, d.data()); });
    if (!snap.metadata.fromCache) { clearTimeout(timer); $("status").textContent = "已同步到你的帳號"; }
    if (!dirty && !saving) loadDraft(); else paintSave();
    renderHistory();
    if (!snap.metadata.fromCache) markReady();
  }, (e) => {
    clearTimeout(timer);
    $("status").textContent = e.code === "revoked" ? "無法存取紀錄" : "同步中斷，請重新開啟頁面";
  });
})();
