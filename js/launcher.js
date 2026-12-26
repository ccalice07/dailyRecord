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
  const p = document.body.dataset.page || "home";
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
// 「只存在這支手機」 note: once the user taps 知道了 it stays away on this device.
function localNoteSeen() { try { return localStorage.getItem("dailyRecord.localnoteSeen") === "1"; } catch (e) { return false; } }
$("localnote-ok").addEventListener("click", () => {
  $("localnote").hidden = true;
  try { localStorage.setItem("dailyRecord.localnoteSeen", "1"); } catch (e) { reportError("saveLocalnote", e); }
});
