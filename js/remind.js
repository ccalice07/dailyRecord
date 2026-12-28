// 健康日誌 — 每日提醒 (Android app only). Local notifications through @capacitor/local-notifications:
// they are scheduled on the phone, nothing is sent anywhere. Settings stay on this device
// (localStorage "dailyRecord.remind"); they are not synced, since each phone has its own notifications.
// Loaded by index.html as a classic script; all files share one global scope.
const RM_KEY = "dailyRecord.remind";
const RM_IDS = { bed: [101], water: [111, 112, 113], log: [121] };
const RM_WATER = ["10:00", "14:00", "17:00"];
const rmNative = () => !!(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform());
const rmPlugin = () => window.Capacitor.registerPlugin("LocalNotifications");
function rmLoad() {
  let s = {};
  try { s = JSON.parse(localStorage.getItem(RM_KEY) || "{}") || {}; } catch (e) { s = {}; }
  const hm = (v, d) => (typeof v === "string" && /^\d{2}:\d{2}$/.test(v) ? v : d);
  return { bed: { on: !!(s.bed && s.bed.on), t: hm(s.bed && s.bed.t, "23:00") }, water: { on: !!(s.water && s.water.on) }, log: { on: !!(s.log && s.log.on), t: hm(s.log && s.log.t, "21:00") } };
}
const rmHM = (t) => t.split(":").map(Number);
// The 記錄 reminder repeats daily from its next time; if today already has a meal, it starts tomorrow.
function rmLogAt(t, now = new Date()) {
  const [h, m] = rmHM(t), at = new Date(now); at.setHours(h, m, 0, 0);
  const rec = days.get(ymd(now)), ate = !!(rec && rec.meals && rec.meals.length) || !!($("date").value === ymd(now) && draft.meals && draft.meals.length);
  if (at <= now || ate) at.setDate(at.getDate() + 1);
  return at;
}
async function rmApply(s) {
  const plugin = rmPlugin();
  await plugin.cancel({ notifications: [...RM_IDS.bed, ...RM_IDS.water, ...RM_IDS.log].map((id) => ({ id })) });
  const list = [], daily = (id, t, body) => { const [hour, minute] = rmHM(t); list.push({ id, title: "健康日誌", body, schedule: { on: { hour, minute }, allowWhileIdle: true } }); };
  if (s.bed.on) daily(RM_IDS.bed[0], s.bed.t, "該準備睡了，放下手機讓身體休息吧");
  if (s.water.on) RM_WATER.forEach((t, i) => daily(RM_IDS.water[i], t, "喝杯水吧 💧"));
  if (s.log.on) list.push({ id: RM_IDS.log[0], title: "健康日誌", body: "今天還沒記飲食，花 10 秒補一下？", schedule: { at: rmLogAt(s.log.t), repeats: true, every: "day", allowWhileIdle: true } });
  if (list.length) await plugin.schedule({ notifications: list });
}
function rmPaint(s) {
  $("rm-bed-on").checked = s.bed.on; $("rm-bed-t").value = s.bed.t;
  $("rm-water-on").checked = s.water.on;
  $("rm-log-on").checked = s.log.on; $("rm-log-t").value = s.log.t;
}
async function rmChanged(e) {
  const msg = $("rm-msg"), turnedOn = e && e.target.type === "checkbox" && e.target.checked;
  const s = { bed: { on: $("rm-bed-on").checked, t: $("rm-bed-t").value || "23:00" }, water: { on: $("rm-water-on").checked }, log: { on: $("rm-log-on").checked, t: $("rm-log-t").value || "21:00" } };
  try {
    if (turnedOn) {
      const plugin = rmPlugin();
      let p = await plugin.checkPermissions();
      if (p.display !== "granted") p = await plugin.requestPermissions();
      if (p.display !== "granted") { e.target.checked = false; msg.textContent = "沒有通知權限：請到手機的「設定 → 應用程式 → 健康日誌 → 通知」允許"; return; }
    }
    localStorage.setItem(RM_KEY, JSON.stringify(s));
    await rmApply(s);
    msg.textContent = s.bed.on || s.water.on || s.log.on ? "已設定提醒 ✓" : "提醒都已關閉";
  } catch (err) {
    reportError("remind", err);
    msg.textContent = "提醒沒有設定成功，請再試一次";
  }
}
if (rmNative()) {
  $("remind-card").hidden = false;
  rmPaint(rmLoad());
  ["rm-bed-on", "rm-water-on", "rm-log-on", "rm-bed-t", "rm-log-t"].forEach((id) => $(id).addEventListener("change", rmChanged));
  // Leaving the app after logging a meal moves tonight's 記錄 reminder to tomorrow.
  document.addEventListener("visibilitychange", () => {
    const s = rmLoad();
    if (document.visibilityState === "hidden" && s.log.on) rmApply(s).catch((err) => reportError("remind", err));
  });
  // Once the records are loaded (day.js sets data-loaded), set tonight's 記錄 reminder from today's meals.
  new MutationObserver((_, ob) => {
    if (!document.documentElement.dataset.loaded) return;
    ob.disconnect(); const s = rmLoad(); if (s.log.on) rmApply(s).catch((err) => reportError("remind", err));
  }).observe(document.documentElement, { attributes: true, attributeFilter: ["data-loaded"] });
}
