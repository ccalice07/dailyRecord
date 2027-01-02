// 健康日誌 — sleep from Health Connect (Samsung Health, Google 健康, watches). Android app only: the native plugin
// is android/app/src/main/java/io/github/ccalice07/dailyrecord/HealthSleepPlugin.kt. Once connected, every start of
// the app (and its return to the front, at most once an hour) reads the last 30 days of sleep and hands it to the
// same import as Apple 健康 (importHealthSleep in js/day.js): only days with no sleep yet are filled, naps are added,
// nothing typed by hand is changed. hcLines is in js/lib/healthimport.js.
// Loaded by index.html as a classic script; all files share one global scope.
const HC_KEY = "dailyRecord.hc", HC_EVERY = 60 * 60 * 1000;
const hcAndroid = () => !!(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform()
  && window.Capacitor.getPlatform && window.Capacitor.getPlatform() === "android");
if (hcAndroid()) {
  const HC = window.Capacitor.registerPlugin("HealthSleep");
  const hcGet = () => { try { return JSON.parse(localStorage.getItem(HC_KEY) || "{}") || {}; } catch (e) { return {}; } };
  const hcSet = (o) => { try { localStorage.setItem(HC_KEY, JSON.stringify({ ...hcGet(), ...o })); } catch (e) { reportError("hcSave", e); } };
  let hcState = null, hcBusy = false;
  const loaded = () => !!document.documentElement.dataset.loaded;
  const skip = () => (typeof DEMO !== "undefined" && DEMO) || trialOver;
  $("hc").hidden = false; $("hk").hidden = true; // Android: Health Connect here instead of the iPhone Shortcut import
  const when = (t) => { const d = new Date(t); return (d.getMonth() + 1) + "/" + d.getDate() + " " + hhmm(d); };
  async function hcPaint() {
    try { hcState = await HC.status(); } catch (e) { hcState = { available: "none", granted: false }; reportError("hcStatus", e); }
    const s = hcState, saved = hcGet(), on = s.available === "ok" && s.granted;
    $("hc-connect").hidden = on; $("hc-now").hidden = !on; $("hc-settings").hidden = s.available !== "ok";
    $("hc-connect").textContent = s.available === "ok" ? "連接 Health Connect" : s.available === "update" ? "更新 Health Connect" : "安裝 Health Connect";
    $("hc-state").textContent = on ? "✓ 已連接，打開 App 時會自動補上還沒記的睡眠" + (saved.at ? "。上次匯入：" + when(saved.at) : "")
      : s.available === "ok" ? (saved.on ? "讀取睡眠的權限被關掉了，按下面重新連接" : "還沒連接")
        : s.available === "update" ? "要先更新 Health Connect 才能匯入" : "這支手機還沒有 Health Connect（Android 9 以上可以從 Play 商店安裝）";
    if (!on && saved.on && s.available === "ok") hcSet({ on: false });
    return on;
  }
  async function hcImport(auto) {
    if (hcBusy || !loaded()) return;
    if (auto ? skip() : trialRefuse()) return;
    hcBusy = true; $("hc-now").disabled = true;
    const msg = $("hc-msg");
    try {
      if (!auto) { msg.hidden = false; msg.textContent = "讀取中…"; }
      const r = await HC.read({ days: 30 });
      hcSet({ at: Date.now(), on: true });
      const text = hcLines(r && r.sessions);
      const out = text ? await importHealthSleep(text) : "Health Connect 裡最近 30 天沒有睡眠紀錄";
      if (!auto) msg.textContent = out;
      else if (out.includes("✓")) toast(out);
    } catch (e) {
      if (e && e.code === "not_granted") { hcSet({ on: false }); if (!auto) msg.textContent = "沒有讀取睡眠的權限，請重新連接"; }
      else { reportError("hcRead", e); if (!auto) msg.textContent = "讀取 Health Connect 失敗，請再試一次"; }
    } finally { hcBusy = false; $("hc-now").disabled = false; hcPaint(); }
  }
  const hcAuto = async (force) => {
    const saved = hcGet(); if (!saved.on) return;
    if (!force && saved.at && Date.now() - saved.at < HC_EVERY) return;
    if (await hcPaint()) hcImport(true);
  };
  $("hc-connect").addEventListener("click", async () => {
    const msg = $("hc-msg"); msg.hidden = true;
    if (!hcState || hcState.available !== "ok") { HC.openSettings().catch((e) => reportError("hcOpen", e)); return; }
    try {
      const r = await HC.request();
      if (r && r.granted) { hcSet({ on: true }); await hcPaint(); hcImport(false); }
      else { msg.hidden = false; msg.textContent = "沒有允許讀取睡眠，可以之後再連接"; }
    } catch (e) { reportError("hcRequest", e); msg.hidden = false; msg.textContent = "打不開 Health Connect 的權限畫面"; }
  });
  $("hc-now").addEventListener("click", () => hcImport(false));
  $("hc-settings").addEventListener("click", () => HC.openSettings().catch((e) => reportError("hcOpen", e)));
  // Health Connect's 「為什麼要這個權限」 link opens the app: show the privacy policy (js/terms.js).
  const showWhy = () => { const go = () => $("terms-view").click(); if (loaded()) go(); else setTimeout(showWhy, 300); };
  HC.launchReason().then((r) => { if (r && r.reason === "rationale") showWhy(); }, () => {});
  HC.addListener("rationale", showWhy);
  hcPaint();
  // After the records are loaded (day.js sets data-loaded), and when the app comes back to the front.
  if (loaded()) hcAuto(true);
  else new MutationObserver((_, ob) => { if (!loaded()) return; ob.disconnect(); hcAuto(true); }).observe(document.documentElement, { attributes: true, attributeFilter: ["data-loaded"] });
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") hcAuto(false); });
}
