// 健康日誌 — icon home and bottom bar. Navigation itself is the existing [data-go] handler (js/pages.js);
// this file adds: open a 過往記錄 tab (data-pastcat), scroll to one card on the page (data-jump),
// mark the current page in the bottom bar, and the line under the greeting.
// Loaded by index.html as a classic script after the others; all files share one global scope.
document.addEventListener("click", (e) => {
  const b = e.target.closest(".ic[data-go]"); if (!b) return; // runs after pages.js has shown the page
  if (b.dataset.pastcat) { const t = document.querySelector('[data-past="' + b.dataset.pastcat + '"]'); if (t) t.click(); }
  if (b.dataset.jump) {
    const el = document.querySelector(b.dataset.jump), card = el && (el.closest("section") || el);
    if (card) requestAnimationFrame(() => card.scrollIntoView({ block: "start", behavior: "smooth" }));
  }
});
function paintTabbar() {
  let p = (document.body && document.body.dataset.page) || "home"; if (p === "older") p = "past"; // 更早的記錄 belongs to 過往記錄
  document.querySelectorAll("#tabbar [data-go]").forEach((b) => b.setAttribute("aria-current", b.dataset.go === p ? "page" : "false"));
}
// show() sets body[data-page]; follow it instead of changing show().
new MutationObserver(paintTabbar).observe(document.body, { attributes: true, attributeFilter: ["data-page"] });
paintTabbar();
// Greeting line: today's date (the logging streak is already in the 還沒記 row below). No name is stored.
function paintProfile() {
  const d = new Date();
  $("profile-sub").textContent = (d.getMonth() + 1) + " 月 " + d.getDate() + " 日・星期" + "日一二三四五六"[d.getDay()];
}
paintProfile();
document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") paintProfile(); });
// Profile picture: tap it for a small menu (pick / remove / go to settings). The photo is cropped to the
// middle square, drawn at 192×192 and kept in profile.avatar as a JPEG data URL (~10–20 KB), so it syncs
// with the account and goes into backups. It is never sent to AI (goalInfo picks its own fields).
const AV_SIZE = 192;
function paintAvatar() {
  const ok = isAvatar(profile.avatar), img = $("av-img");
  if (ok) { if (img.getAttribute("src") !== profile.avatar) img.src = profile.avatar; } else img.removeAttribute("src");
  img.hidden = !ok;
  $("av-btn").classList.toggle("has-img", ok);
  $("av-pick").textContent = ok ? "更換照片" : "選擇照片";
  $("av-del").hidden = !ok;
}
function avMenu(open) {
  $("av-menu").hidden = !open;
  $("av-btn").setAttribute("aria-expanded", String(open));
  if (open) $("av-pick").focus();
}
function avMsg(t) { $("av-msg").textContent = t; }
async function saveAvatar(avatar) {
  const next = { ...profile };
  if (avatar) next.avatar = avatar; else delete next.avatar;
  try { await setMeta("profile", next); profile = next; paintAvatar(); avMsg(""); return true; }
  catch (e) { reportError("avatar", e); avMsg("頭像沒存成功，請檢查網路後再試一次"); return false; }
}
async function avatarFrom(file) {
  const { img, w, h } = await decodeImage(file);
  const side = Math.min(w, h);
  const c = document.createElement("canvas");
  c.width = c.height = AV_SIZE;
  const g = c.getContext("2d");
  g.fillStyle = "#fff"; g.fillRect(0, 0, AV_SIZE, AV_SIZE); // a transparent PNG would turn black as JPEG
  g.drawImage(img, (w - side) / 2, (h - side) / 2, side, side, 0, 0, AV_SIZE, AV_SIZE);
  if (img.close) img.close();
  return c.toDataURL("image/jpeg", 0.8);
}
$("av-btn").addEventListener("click", (e) => { e.stopPropagation(); avMenu($("av-menu").hidden); });
$("av-pick").addEventListener("click", () => { avMenu(false); $("av-file").click(); });
$("av-del").addEventListener("click", async () => { avMenu(false); await saveAvatar(null); $("av-btn").focus(); });
$("av-set").addEventListener("click", () => { avMenu(false); show("set"); });
$("av-file").addEventListener("change", async () => {
  const file = $("av-file").files && $("av-file").files[0];
  $("av-file").value = "";
  if (!file) return;
  avMsg("處理照片中…");
  let url;
  try { url = await avatarFrom(file); }
  catch (e) { avMsg("這張照片的格式無法讀取，請換一張"); return; }
  if (!isAvatar(url)) { avMsg("這張照片處理後太大，請換一張"); return; }
  await saveAvatar(url);
});
document.addEventListener("click", (e) => { if (!$("av-menu").hidden && !e.target.closest(".av-wrap")) avMenu(false); });
document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !$("av-menu").hidden) { avMenu(false); $("av-btn").focus(); } });
// 補記昨天: before 11:00, if yesterday has no sleep and no meal, offer to fill it in. ✕ hides it for today.
const YDAY_KEY = "dailyRecord.ydaySeen";
function paintYday() {
  const box = $("yday"), today = ymd(new Date()), y = shift(today, -1), r = days.get(y) || {};
  let seen = ""; try { seen = localStorage.getItem(YDAY_KEY) || ""; } catch (e) { /* storage blocked */ }
  const missing = [sleepMin(r.sleep) == null && !(r.sleep || {}).nap ? "睡眠" : "", !(r.meals || []).length ? "飲食" : ""].filter(Boolean);
  // Only for people who log: a first-time user (no records at all) is not nagged about a day before they started.
  box.hidden = !(ready && metaLoaded && days.size && new Date().getHours() < 11 && missing.length && seen !== today && !document.documentElement.classList.contains("demo"));
  if (!box.hidden) $("yday-t").textContent = "昨天的" + missing.join("和") + "還沒記，要補一下嗎？";
}
// Opens yesterday on the first page that is missing (睡眠, else 飲食); the date bar shows it is yesterday.
$("yday-go").addEventListener("click", async () => {
  await goto(shift(ymd(new Date()), -1));
  show(sleepMin((days.get(cur) || {}).sleep) == null ? "sleep" : "food");
});
$("yday-x").addEventListener("click", () => { $("yday").hidden = true; try { localStorage.setItem(YDAY_KEY, ymd(new Date())); } catch (e) { reportError("saveYday", e); } });

// 「只存在這支手機」 note: once the user taps 知道了 it stays away on this device.
function localNoteSeen() { try { return localStorage.getItem("dailyRecord.localnoteSeen") === "1"; } catch (e) { return false; } }
// Records only on this phone: said from the first record on, when there is something to lose. A guest trial
// (#localnote-in, js/signin.js) says how many days are left from the start.
function paintLocalNote() { $("localnote").hidden = localNoteSeen() || (!days.size && $("localnote-in").hidden); }
$("localnote-ok").addEventListener("click", () => {
  $("localnote").hidden = true;
  try { localStorage.setItem("dailyRecord.localnoteSeen", "1"); } catch (e) { reportError("saveLocalnote", e); }
});
