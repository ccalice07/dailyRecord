// 健康日誌 — appearance, home page and ☰ menu, 過往記錄, history charts.
// Loaded by index.html as a classic script; all files share one global scope.
// ---------- appearance: 自動 follows the phone/claude.ai setting; 淺色/深色 override it ----------
const root = document.documentElement;
let themePref = "auto", hostTheme = root.getAttribute("data-theme"), ourTheme;
try { themePref = localStorage.getItem("dailyRecord.theme") || "auto"; } catch (e) { reportError("readTheme", e); }
function applyTheme() {
  const want = themePref === "auto" ? hostTheme : themePref;
  ourTheme = want || null;
  if (want) root.setAttribute("data-theme", want); else root.removeAttribute("data-theme");
  document.querySelectorAll("[data-theme-set]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.themeSet === themePref)));
  try { renderHistory(); } catch (e) { reportError("themeRender", e); }
}
// The viewer may set data-theme itself: remember its choice for 自動, and keep ours when overridden.
new MutationObserver(() => {
  const now = root.getAttribute("data-theme");
  if (now === ourTheme) return; // our own change
  hostTheme = now;
  if (themePref !== "auto" && hostTheme !== themePref) applyTheme();
}).observe(root, { attributes: true, attributeFilter: ["data-theme"] });
document.querySelectorAll("[data-theme-set]").forEach((b) => b.addEventListener("click", () => {
  themePref = b.dataset.themeSet;
  try { localStorage.setItem("dailyRecord.theme", themePref); } catch (e) { reportError("saveTheme", e); }
  applyTheme();
}));

// ---------- language: 繁體中文 (the source text) or English (js/lib/i18n.js) ----------
// English replaces the page's text and its placeholder / aria-label / title attributes, and a MutationObserver
// does the same for text the scripts add later. Anything inside translate="no" (or typed into a field) is left
// alone. <option> values are pinned to the Chinese text first, so saved records never change language.
// Switching back to Chinese reloads the page (the originals are not kept).
let uiLang = "zh";
try { uiLang = localStorage.getItem("dailyRecord.lang") === "en" ? "en" : "zh"; } catch (e) { reportError("readLang", e); }
const I18N_ATTRS = ["placeholder", "aria-label", "title"];
const skipI18n = (el) => !el || el.closest("[translate='no'], script, style, textarea");
function i18nText(n) {
  if (skipI18n(n.parentElement)) return;
  if (n.parentElement.tagName === "OPTION" && !n.parentElement.hasAttribute("value")) n.parentElement.value = n.parentElement.textContent;
  const t = translateText(n.nodeValue, uiLang); if (t != null && t !== n.nodeValue) n.nodeValue = t;
}
function i18nAttrs(el) {
  if (!el || el.closest("[translate='no']")) return; // a textarea's placeholder is UI text, its value isn't touched
  for (const a of I18N_ATTRS) { const v = el.getAttribute(a); const t = v && translateText(v, uiLang); if (t != null && t !== v) el.setAttribute(a, t); }
}
function i18nTree(node) {
  if (node.nodeType === 3) { i18nText(node); return; }
  if (node.nodeType !== 1) return;
  i18nAttrs(node);
  node.querySelectorAll("[placeholder], [aria-label], [title]").forEach(i18nAttrs);
  const w = document.createTreeWalker(node, NodeFilter.SHOW_TEXT); let n; while ((n = w.nextNode())) i18nText(n);
}
async function startI18n() {
  document.querySelectorAll("[data-lang-set]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.langSet === uiLang)));
  if (uiLang !== "en") return;
  root.lang = "en";
  await globalThis.i18nReady; // js/lib/index.js loads the dictionary only for English
  i18nTree(document.body); document.title = translateText(document.title, "en") || document.title;
  new MutationObserver((ms) => {
    for (const m of ms) {
      if (m.type === "childList") m.addedNodes.forEach(i18nTree);
      else if (m.type === "characterData") i18nText(m.target);
      else i18nAttrs(m.target);
    }
  }).observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: I18N_ATTRS });
}
document.querySelectorAll("[data-lang-set]").forEach((b) => b.addEventListener("click", async () => {
  if (b.dataset.langSet === uiLang) return;
  try { localStorage.setItem("dailyRecord.lang", b.dataset.langSet); } catch (e) { reportError("saveLang", e, "語言設定沒存起來"); return; }
  if (dirty) await flushSave();
  if (DEMO) location.hash = DEMO_FEMALE ? "demo" : "demo-m"; // js/boot.js took it off the address; without it the reload leaves the demo
  location.reload();
}));

// ---------- pages: home, sleep, food, body, hist (☰ menu) ----------
const PAGES = { home: "", sleep: "睡眠", food: "飲食", body: "身體狀況", plan: "運動計畫", ai: "AI 建議", past: "過往記錄", older: "更早的記錄", nb: "美食手帳", hist: "週報", set: "目標與設定" };
const VIEWS = { hist: "view-hist", past: "view-past", older: "view-older", nb: "view-nb", ai: "view-ai", plan: "view-plan", set: "view-set" };
let page = "home";
const HISTORY_PAGES = ["past", "older", "nb", "hist", "plan", "body"];
let historyStale = false, homeQueued = false;
// Phone back button (Android 返回鍵, iPhone swipe back): pages here are sections of one document, so without this
// "back" leaves the app. One guard entry in the browser history (same address, so no hashchange) turns it into
// "back to 首頁" or "close the ☰ menu". On 首頁 back leaves as usual. A sandboxed frame may refuse; then nothing changes.
let backGuard = false, backSkip = false, backPopping = false;
function armBack() { if (backGuard) return; try { history.pushState({ hj: "back" }, ""); backGuard = true; } catch (e) { /* refused: plain back */ } }
function dropBack() { if (!backGuard || backPopping) return; backGuard = false; backSkip = true; try { history.back(); } catch (e) { backSkip = false; } }
window.addEventListener("popstate", () => {
  if (backSkip) { backSkip = false; return; } // our own dropBack()
  backGuard = false; backPopping = true;
  try {
    if (!$("menu").hidden) { closeMenu(); if (page !== "home") armBack(); }
    else if (!$("wkday").hidden) { closeWkDay(); if (page !== "home") armBack(); }
    else if (!$("nbbig").hidden) { closeNbBig(); if (page !== "home") armBack(); }
    else if (!$("nbnote").hidden) { closeNote(true); if (page !== "home") armBack(); }
    else if (page === "body" && wkReturn === "plan") { wkReturn = null; goto(ymd(new Date())); show("plan"); }
    else if (pastReturn && page === pastCat) backToOlder();
    else if (page === "older") show("past");
    else if (page !== "home") show("home");
  } finally { backPopping = false; }
});
// 身體狀況 opens on 心情, 精神 and 體重. The rest is folded each time the page is opened, not when the day changes,
// so going through several days with a part open keeps it open.
function foldBody() { ["wk-more", "h-more", "period-more", "cycle-more"].forEach((id) => { $(id).open = false; }); }
function show(p, keepScroll) {
  if (!(p in PAGES) || (p === "ai" && document.documentElement.classList.contains("no-ai"))) p = "home";
  // Navigation by the user (a menu item, a home tile…): move focus to the new page's heading afterwards,
  // so screen readers announce the page change. Not on first load.
  const byUser = !!(document.activeElement && document.activeElement.closest && document.activeElement.closest("[data-go], #menu, .tile"));
  if (p !== pastCat) pastReturn = null; // a day opened from 更早的記錄: back returns there until you go elsewhere
  $("older-return").hidden = !pastReturn;
  if (p !== "body") wkReturn = null; // 運動計畫 → 修改 → 身體狀況 shows a way back only until you go elsewhere
  page = p; const hist = p === "hist", past = p === "past", off = p in VIEWS;
  $("view-day").dataset.show = p;
  if (document.body) document.body.dataset.page = p; // lets css/app.css widen 過往記錄 and 週報 on large screens
  $("view-day").hidden = off; Object.entries(VIEWS).forEach(([k, id]) => { $(id).hidden = k !== p; }); $("datebar").hidden = off || p === "home"; // 首頁 always shows today
  if (p === "home" && cur !== ymd(new Date())) goto(ymd(new Date()));
  if (off && p !== "nb") $("savebar").hidden = true; else paintQuiet(); // 美食手帳 edits the day too: keep save/undo // js/core.js: routine save texts stay hidden
  $("pagename").textContent = PAGES[p];
  document.title = (PAGES[p] ? (translateText(PAGES[p], uiLang) || PAGES[p]) + (uiLang === "en" ? " · " : "・") : "") + (uiLang === "en" ? "Health Journal" : "健康日誌");
  document.querySelectorAll("#menu [data-go]").forEach((b) => b.setAttribute("aria-current", b.dataset.go === p ? "page" : "false"));
  if (HISTORY_PAGES.includes(p) && (historyStale || hist || p === "plan")) renderHistory();
  if (p === "home") paintHome();
  if (past) renderPast();
  if (p === "older") renderOlder();
  if (p === "nb") { nbDay = cur; renderNotebook(); }
  if (p === "set") paintSettings();
  if (p === "body") { foldBody(); renderPattern(); }
  closeMenu();
  if (!keepScroll) window.scrollTo(0, 0);
  if (byUser) $("apptitle").focus({ preventScroll: true });
  paintTotop();
  try { localStorage.setItem("dailyRecord.page", p); } catch (e) { reportError("savePage", e); }
  if (p !== "home") armBack(); else dropBack(); // back button: see armBack()
}
function tab(which) { show(which === "hist" ? "hist" : (which === "day" ? "home" : which)); }
function openMenu() {
  paintHome();
  $("menu").hidden = false; $("menubtn").setAttribute("aria-expanded", "true");
  armBack(); // back closes the menu
}

function closeMenu() {
  const was = !$("menu").hidden;
  $("menu").hidden = true; $("menubtn").setAttribute("aria-expanded", "false");
  if (was && page === "home") dropBack(); // closed by hand on 首頁: back leaves again
}
$("menubtn").addEventListener("click", (e) => { e.stopPropagation(); $("menu").hidden ? openMenu() : closeMenu(); });
document.addEventListener("click", (e) => {
  const go = e.target.closest("[data-go]");
  if (go) { hideToast(); show(go.dataset.go); if (go.dataset.go === "ai") autoAdvice(); return; }
  if (!$("menu").hidden && !e.target.closest("#menu")) closeMenu();
});
document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !$("menu").hidden) { closeMenu(); $("menubtn").focus(); } });

// 還沒記 chips + 連續記錄 streak on the home page.
function paintTodo() {
  const today = ymd(new Date()), isToday = cur === today, miss = [];
  const s = draft.sleep || {}, meals = draft.meals || [], h = draft.health || {};
  if (sleepMin(s) == null && !s.nap) miss.push(["睡眠", "sleep"]);
  if (isToday) {
    const hr = new Date().getHours(), has = (t) => meals.some((m) => m.type === t);
    if (hr >= 10 && !has("早餐")) miss.push(["早餐", "food"]);
    if (hr >= 14 && !has("午餐")) miss.push(["午餐", "food"]);
    if (hr >= 20 && !has("晚餐")) miss.push(["晚餐", "food"]);
  } else if (!meals.length) miss.push(["飲食", "food"]);
  if (!(draft.water > 0)) miss.push(["喝水", "food"]);
  if (!h.mood) miss.push(["心情", "body"]);
  const box = $("todo-chips"); box.innerHTML = "";
  miss.forEach(([t, pg]) => { const b = document.createElement("button"); b.type = "button"; b.dataset.go = pg; b.textContent = t; box.appendChild(b); });
  $("todo-label").textContent = miss.length ? (isToday ? "今天還沒記：" : "這天還沒記：") : (isToday ? "今天的都記好了 ✓" : "這天的都記好了 ✓");
  $("todo-label").parentElement.classList.toggle("done", !miss.length);
  let n = 0, d = days.has(today) ? today : shift(today, -1);
  while (days.has(d) && n < 3650) { n++; d = shift(d, -1); }
  const st = $("streak"); st.hidden = !isToday || n < 2;
  if (!st.hidden) st.textContent = "🔥 已連續記錄 " + n + " 天" + (days.has(today) ? "" : "，今天記一下就能延續");
}
// Home tiles and menu hints, refreshed whenever the day changes (called from paintSave).
let openStart = null;
// 異常提醒 (anomalies in js/lib/stats.js): unusual weight change or 3 short nights in a row, for today.
function paintAlerts() {
  const box = $("alerts"), a = ready ? anomalies(days, ymd(new Date())) : [];
  box.hidden = !a.length; box.replaceChildren();
  a.forEach((x) => { const p = document.createElement("p"); p.textContent = (x.kind === "weight" ? "⚖️ " : "😴 ") + x.text; box.appendChild(p); });
}
// Typing in a note fires paintSave() on every input; 首頁 only needs to be drawn once per frame, and only when shown.
function paintHomeSoon() {
  if (homeQueued) return; homeQueued = true;
  requestAnimationFrame(() => { homeQueued = false; if (page === "home") paintHome(); });
}
function paintHome() {
  $("demo-card").hidden = !(ready && metaLoaded && !days.size && !document.documentElement.classList.contains("demo"));
  if (mode === "local") paintLocalNote();
  paintAlerts();
  try {
    const s = draft.sleep || {}, m = sleepMin(s), naps = s.nap || 0;
    const sg = sleepGoal();
    $("h-sleep-big").textContent = m != null ? (m / 60).toFixed(1) + "／" + sg + " 小時" + (m >= sg * 60 ? " ✓" : "") : "—";
    $("h-sleep-sub").textContent = m != null ? s.bed + " → " + s.wake + (naps ? " · 小睡 " + naps + " 分" : "") : (naps ? "小睡 " + naps + " 分" : "還沒有記錄，點這裡填寫");
    const dbt = sleepDebt(cur), dEl = $("h-sleep-debt");
    dEl.hidden = !dbt || dbt.nights < 2;
    if (dbt) { dEl.classList.toggle("rose", dbt.min >= 180); dEl.textContent = dbt.min > 30 ? "近 7 晚睡眠負債：少睡 " + (dbt.min / 60).toFixed(1) + " 小時" : "近 7 晚睡眠充足 👍"; }
    const st = $("h-sleep-state");
    st.hidden = !openStart; if (openStart) st.textContent = "🌙 計時中，從 " + hhmm(new Date(openStart)) + " 開始";
    $("m-sleep").textContent = m != null ? (m / 60).toFixed(1) + " 小時" + (naps ? "・小睡 " + naps + " 分" : "") : (openStart ? "計時中" : "還沒有記錄");

    const meals = draft.meals || [], nut = sumNut(meals), w = draft.water || 0, goal = waterGoal();
    $("h-food-big").textContent = meals.length ? meals.length + " 餐" : "—";
    $("h-food-sub").textContent = nut ? "約 " + Math.round(nut.kcal) + " 大卡・蛋白質 " + Math.round(nut.protein) + " g" : (meals.length ? meals.map((x) => x.type).join("、") : "還沒有記錄，點這裡填寫");
    $("h-water-bar").style.width = Math.min(100, Math.round(w / goal * 100)) + "%";
    $("h-water").textContent = "喝水 " + w + "／" + goal + " 杯";
    $("m-food-hint").textContent = (meals.length ? meals.length + " 餐・" : "") + "水 " + w + "／" + goal + " 杯";

    const h = draft.health || {}, bits = [];
    if (h.energy) bits.push("精神" + ENERGY[h.energy - 1]);
    if (h.weight) bits.push(h.weight + " kg");
    if (h.workout) bits.push(wk(h.workout).name);
    if (h.exercise) bits.push("運動 " + h.exercise + " 分");
    if ((h.symptoms || []).length) bits.push(h.symptoms.join("、"));
    $("h-body-big").textContent = h.mood ? "心情" + MOOD[h.mood - 1] : "—";
    $("h-body-sub").textContent = bits.length ? bits.join("・") : (h.mood ? "" : "還沒有記錄，點這裡填寫");
    // weekly workout goal: active days this week (Mon–Sun) against profile.weeklyWorkouts; today counts from the draft
    const today = ymd(new Date()), mon = mondayOf(today), wg = weeklyGoal();
    let act = 0;
    for (let i = 0; i < 7; i++) { const d = shift(mon, i); if (d > today) break; if (isActiveDay(d === cur ? draft : days.get(d))) act++; }
    $("h-wk-bar").style.width = Math.min(100, Math.round(act / wg * 100)) + "%";
    $("h-wk").textContent = "本週運動 " + act + "／" + wg + " 天" + (act >= wg ? " ✓" : "");
    paintTodo();
    if (typeof paintYday === "function") paintYday(); // js/launcher.js (loaded later)
    const cy = $("h-cycle"), ci = cycleOn() ? cycleInfo(cur) : null;
    cy.hidden = !ci; cy.classList.toggle("rose", !!ci && ci.phase === "延遲");
    if (ci) cy.textContent = ci.phase === "延遲" ? "⚠️ 經期比預計晚 " + (-ci.untilNext) + " 天・點這裡看可能原因" : "經期：週期第 " + ci.day + " 天・" + ci.phase;
    const pg = proteinGoal(), prot = nut ? Math.round(nut.protein) : 0;
    $("h-prot-wrap").hidden = !pg; $("h-prot").hidden = !pg;
    if (pg) { $("h-prot-bar").style.width = Math.min(100, Math.round(prot / pg * 100)) + "%"; $("h-prot").textContent = "蛋白質 " + prot + "／" + pg + " g" + (prot >= pg ? " ✓" : ""); }
    $("m-body").textContent = [h.mood ? "心情" + MOOD[h.mood - 1] : "", h.weight ? h.weight + " kg" : ""].filter(Boolean).join("・") || (cycleOn() ? "心情、體重、運動、經期" : "心情、體重、運動");
  } catch (e) { reportError("paintHome", e); }
}
function paintTotop() { $("totop").hidden = Object.values(VIEWS).every((id) => $(id).hidden) || window.scrollY < 400; }

// ---------- 過往記錄: one category at a time ----------
// The list shows the latest PAST_RECENT days; 「查看更早的記錄」 opens 更早的記錄 (page "older") with the rest.
// pastReturn: a day opened from 更早的記錄, so back returns there at the same scroll position.
const PAST_RECENT = 7;
let pastCat = "sleep", pastReturn = null;
try { pastCat = localStorage.getItem("dailyRecord.pastCat") || "sleep"; } catch (e) { reportError("readPastCat", e); }
document.querySelectorAll("[data-past]").forEach((b) => b.addEventListener("click", () => {
  pastCat = b.dataset.past;
  try { localStorage.setItem("dailyRecord.pastCat", pastCat); } catch (e) { reportError("savePastCat", e); }
  renderPast();
}));
$("past-more").addEventListener("click", () => show("older"));
$("older-back").addEventListener("click", () => show("past"));
$("older-return").addEventListener("click", () => backToOlder());
function backToOlder() {
  const r = pastReturn; pastReturn = null; show("older", true); window.scrollTo(0, r.y);
  const c = document.querySelector('#olderlist .day[data-d="' + r.d + '"]'); if (c) c.focus({ preventScroll: true });
}
function pastHas(r, cat) {
  if (cat === "sleep") { const s = r.sleep || {}; return sleepMin(s) != null || !!s.nap || !!s.quality || !!s.note || s.wakeups != null; }
  if (cat === "food") return (r.meals || []).length > 0 || !!r.water;
  const h = r.health || {}, pd = r.period || {};
  return !!(h.mood || h.energy || h.weight || h.exercise || h.note || (h.workout && h.workout !== "") || (h.symptoms || []).length || pd.flow || pd.pain);
}
// Mood vs sleep / exercise / water over the last 60 days; a pair is shown when both sides have 3+ days.
function moodLinks() {
  const from = shift(ymd(new Date()), -60), recs = days.range(from).map((k) => days.get(k)).filter((r) => (r.health || {}).mood);
  const out = [], g = sleepGoal() * 60;
  const pair = (label, yesName, noName, test) => {
    const y = recs.filter((r) => test(r) === true).map((r) => r.health.mood), n = recs.filter((r) => test(r) === false).map((r) => r.health.mood);
    if (y.length < 3 || n.length < 3) return;
    const a = mean(y), b = mean(n), diff = a - b;
    out.push([label + "：" + yesName + "的日子心情平均 ", elt("b", null, a.toFixed(1)), "（" + y.length + " 天），" + noName + " ", elt("b", null, b.toFixed(1)), "（" + n.length + " 天）" + (Math.abs(diff) >= 0.5 ? (diff > 0 ? "，差得蠻多的 👀" : "") : "，差不多")]);
  };
  pair("😴 睡眠", "睡滿 " + sleepGoal() + " 小時", "沒睡滿", (r) => { const m = sleepMin(r.sleep); return m == null ? null : m >= g; });
  pair("💪 運動", "有運動", "沒運動", (r) => { const h = r.health || {}; return !!(h.exercise || (h.workout && h.workout !== "rest")); });
  pair("💧 喝水", "喝水達標", "沒達標", (r) => (r.water || 0) >= waterGoal());
  if (!out.length) out.push(["記錄心情滿幾天後（睡滿和沒睡滿、有運動和沒運動各 3 天以上），這裡會比較心情和睡眠、運動、喝水的關係。"]);
  return out; // each item: the children of one paragraph
}
// parseSet comes from js/lib/stats.js.
function renderProgress() {
  const box = $("prog"); if (!box) return; box.innerHTML = "";
  const by = new Map();
  days.sortedKeys().forEach((k) => {
    const h = days.get(k).health || {};
    const add = (name, v) => { const p = parseSet(v); if (!name || !p) return; (by.get(name) || by.set(name, []).get(name)).push({ d: k, ...p, raw: String(v) }); };
    Object.entries(h.sets || {}).forEach(([n, v]) => add(n, v));
    (h.extra || []).forEach((e) => e && add(e.name, e.detail));
  });
  const rows = [...by.entries()].filter(([, a]) => a.length >= 2).sort((a, b) => b[1][b[1].length - 1].d.localeCompare(a[1][a[1].length - 1].d));
  if (!rows.length) { const p = document.createElement("p"); p.className = "empty"; p.textContent = "還沒有足夠的紀錄。在「身體狀況」頁選肌力 A／B，填上每個動作的重量和次數，練 2 次以後這裡就會畫出變化。"; box.appendChild(p); return; }
  const cs = getComputedStyle(document.documentElement), col = cs.getPropertyValue("--body").trim(), mut = cs.getPropertyValue("--line").trim();
  rows.forEach(([name, a]) => {
    const useKg = a.filter((x) => x.kg != null).length >= 2, pts = a.filter((x) => (useKg ? x.kg : x.reps) != null).slice(-12);
    const val = (x) => useKg ? x.kg : x.reps, vs = pts.map(val), lo = Math.min(...vs), hi = Math.max(...vs);
    const row = document.createElement("div"); row.className = "prog-row";
    const b = document.createElement("b"); b.textContent = name;
    const first = pts[0], last = pts[pts.length - 1], up = val(last) - val(first);
    const sm = document.createElement("small");
    sm.textContent = md(first.d) + " " + first.raw + " → " + md(last.d) + " " + last.raw;
    if (up > 0) { const u = document.createElement("span"); u.className = "up"; u.textContent = "  ↑ " + (useKg ? "+" + +up.toFixed(1) + " kg" : "+" + up + " 下"); sm.appendChild(u); }
    const svg = svgEl("svg", { viewBox: "0 0 110 40", role: "img", "aria-label": name + (useKg ? " 重量" : " 次數") + "變化" });
    svg.appendChild(svgEl("line", { x1: 0, x2: 110, y1: 36, y2: 36, stroke: mut, "stroke-width": 1 }));
    const X = (i) => pts.length === 1 ? 55 : 4 + i * 102 / (pts.length - 1), Y = (v) => hi === lo ? 20 : 34 - (v - lo) / (hi - lo) * 28;
    svg.appendChild(svgEl("polyline", { points: pts.map((x, i) => X(i) + "," + Y(val(x))).join(" "), fill: "none", stroke: col, "stroke-width": 2, "stroke-linejoin": "round" }));
    pts.forEach((x, i) => svg.appendChild(svgEl("circle", { cx: X(i), cy: Y(val(x)), r: i === pts.length - 1 ? 3 : 2, fill: col })));
    row.append(b, svg, sm); box.appendChild(row);
  });
}
// 經期階段模式: per phase, average mood/energy and most common symptoms from your own records.
function renderPattern() {
  const box = $("cy-pattern"); if (!box) return;
  box.replaceChildren(); box.hidden = true;
  if (!cycleOn()) return;
  const from = shift(ymd(new Date()), -240), agg = {};
  days.range(from).forEach((k) => {
    const r = days.get(k), h = r.health || {};
    if (!h.mood && !h.energy && !(h.symptoms || []).length) return;
    const ci = cycleInfo(k); if (!ci || ci.phase === "延遲") return;
    const a = agg[ci.phase] || (agg[ci.phase] = { n: 0, mood: [], energy: [], sym: {} });
    a.n++; if (h.mood) a.mood.push(h.mood); if (h.energy) a.energy.push(h.energy);
    (h.symptoms || []).forEach((x) => { a.sym[x] = (a.sym[x] || 0) + 1; });
  });
  const order = ["月經期", "濾泡期", "排卵期", "黃體期"].filter((ph) => agg[ph] && agg[ph].n >= 3);
  if (!order.length) return;
  const line = (ph) => {
    const a = agg[ph], top = Object.entries(a.sym).sort((x, y) => y[1] - x[1]).slice(0, 2).filter(([, c]) => c >= 2).map(([x]) => x);
    return elt("p", null, elt("b", null, ph), "（" + a.n + " 天）：" + [a.mood.length ? "心情 " + mean(a.mood).toFixed(1) : "", a.energy.length ? "精神 " + mean(a.energy).toFixed(1) : "", top.length ? "常見 " + top.join("、") : ""].filter(Boolean).join("・"));
  };
  const out = [elt("h3", { className: "subhead" }, "你的週期模式"), ...order.map(line)];
  const now = cycleInfo(ymd(new Date()));
  if (now && agg[now.phase] && agg[now.phase].n >= 3) {
    const a = agg[now.phase], top = Object.entries(a.sym).sort((x, y) => y[1] - x[1]).filter(([, c]) => c >= 2).map(([x]) => x)[0];
    const low = a.mood.length && mean(a.mood) < 3;
    out.push(elt("p", { className: "now" }, "現在是" + now.phase + "。" + (top ? "你這個階段常出現「" + top + "」，" : "") + (low ? "心情也比較容易低落，對自己溫柔一點、早點休息。" : "照平常的節奏就好。")));
  }
  box.replaceChildren(...out); box.hidden = false;
}
// One day's card in 過往記錄 or 更早的記錄 (from: the page to come back to with ← back).
function pastCard(k, from) {
    const r = days.get(k), d = parse(k);
    const b = document.createElement("button"); b.type = "button"; b.className = "day"; b.dataset.d = k;
    const top = document.createElement("div"); top.className = "top";
    const l = document.createElement("span"); l.textContent = (d.getMonth() + 1) + " 月 " + d.getDate() + " 日 " + WEEK[d.getDay()];
    const rr = document.createElement("span"); rr.className = "fieldlabel"; rr.textContent = "查看 ›";
    top.append(l, rr);
    const pills = document.createElement("div"); pills.className = "pills";
    const lines = document.createElement("div"); lines.className = "lines";
    const cls = { sleep: "s", food: "m", body: "h" }[pastCat];
    const add = (t) => { const s = document.createElement("span"); s.className = "pill " + cls; s.textContent = t; pills.appendChild(s); };
    const line = (k2, t) => { const x = document.createElement("div"); if (k2) { const sp = document.createElement("span"); sp.className = "k"; sp.textContent = k2 + "："; x.appendChild(sp); } x.appendChild(document.createTextNode(t)); lines.appendChild(x); };
    if (pastCat === "sleep") {
      const s = r.sleep || {}, m = sleepMin(s);
      if (m != null) add((m / 60).toFixed(1) + " 小時");
      if (s.quality) add("品質 " + QUAL[s.quality - 1]);
      if (s.wakeups != null) add("醒來 " + s.wakeups + " 次");
      if (s.bed && s.wake) line("主要睡眠", s.bed + " → " + s.wake);
      if ((s.naps || []).length) line("小睡", s.naps.map((n) => n.start + "–" + n.end).join("、") + "（共 " + (s.nap || 0) + " 分）");
      else if (s.nap) line("小睡", s.nap + " 分");
      if (s.note) line("備註", s.note);
    } else if (pastCat === "food") {
      const ms = r.meals || [], nt = sumNut(ms);
      if (ms.length) add(ms.length + " 餐");
      if (nt) add("約 " + Math.round(nt.kcal) + " 大卡・蛋白質 " + Math.round(nt.protein) + " g");
      if (r.water) add("水 " + r.water + " 杯");
      ms.forEach((x) => line(x.type || "餐", x.food + (x.nut && x.nut.kcal ? "（約 " + Math.round(x.nut.kcal) + " 大卡）" : "")));
    } else {
      const h = r.health || {}, pd = r.period || {};
      if (h.mood) add("心情 " + MOOD[h.mood - 1]);
      if (h.energy) add("精神 " + ENERGY[h.energy - 1]);
      if (h.weight) add(h.weight + " kg");
      const wkName = h.workout && h.workout !== "rest" ? wk(h.workout).name : "";
      if (wkName || h.exercise) line("運動", [wkName, h.exercise ? h.exercise + " 分鐘" : ""].filter(Boolean).join("・"));
      if (h.sets && Object.keys(h.sets).length) line("訓練", Object.entries(h.sets).map(([n, v]) => n + " " + v).join("、"));
      if (h.moodNote) line("心情小記", h.moodNote);
      if ((h.symptoms || []).length) line("症狀", h.symptoms.join("、"));
      if (pd.flow || pd.pain) line("經期", [pd.flow ? "出血 " + FLOW[pd.flow] : "", pd.pain ? "經痛 " + PAIN[pd.pain] : ""].filter(Boolean).join("・"));
      if (h.note) line("備註", h.note);
    }
    b.append(top);
    if (pills.children.length) b.append(pills);
    if (lines.children.length) b.append(lines);
    b.addEventListener("click", () => { pastReturn = from === "older" ? { y: window.scrollY, d: k } : null; goto(k); show(pastCat); });
    return b;
}
// 更早的記錄: every day older than the 7 on 過往記錄, for the current category, grouped by month.
function renderOlder() {
  const all = days.sortedKeys().slice().reverse().filter((k) => pastHas(days.get(k), pastCat)).slice(PAST_RECENT);
  const name = { sleep: "睡眠", food: "飲食", body: "身體狀況" }[pastCat];
  $("older-h").textContent = "更早的" + name + "記錄（" + all.length + " 天）";
  const list = $("olderlist"), kids = []; let month = "";
  if (!all.length) kids.push(elt("p", { className: "empty" }, "沒有更早的" + name + "記錄。"));
  all.forEach((k) => {
    const m = k.slice(0, 7);
    if (m !== month) { month = m; kids.push(elt("h3", { className: "older-month" }, Number(m.slice(0, 4)) + " 年 " + Number(m.slice(5)) + " 月")); }
    kids.push(pastCard(k, "older"));
  });
  list.replaceChildren(...kids);
}
function renderPast() {
  if (!["sleep", "food", "body"].includes(pastCat)) pastCat = "sleep";
  document.querySelectorAll("[data-past]").forEach((b) => b.setAttribute("aria-selected", String(b.dataset.past === pastCat)));
  document.querySelectorAll(".past-extra").forEach((x) => { x.hidden = x.dataset.cat !== pastCat; });
  $("view-past").classList.toggle("nochart", ![...document.querySelectorAll("#view-past > .past-extra")].some((x) => !x.hidden));
  const all = days.sortedKeys().slice().reverse().filter((k) => pastHas(days.get(k), pastCat));
  const recent = all.filter((k) => diffDays(k, ymd(new Date())) < 30).map((k) => days.get(k));
  const stat = (v, label) => elt("div", { className: "stat" }, elt("span", { className: "num" }, v), elt("span", null, label));
  const note = (...kids) => elt("p", { className: "past-note" }, kids);
  let st = [];
  if (pastCat === "sleep") {
    const ms = recent.map((r) => sleepMin(r.sleep)).filter((m) => m != null);
    // bedtimes before 18:00 count as after midnight (01:00 → 25:00) so averaging works across midnight
    const beds = recent.map((r) => (r.sleep || {}).bed).filter((b) => /^\d{2}:\d{2}$/.test(b || "")).map((b) => { const [h, mi] = b.split(":").map(Number); return (h < 18 ? h + 24 : h) * 60 + mi; });
    const bedMean = beds.length ? mean(beds) : null, sd = beds.length >= 3 ? Math.sqrt(mean(beds.map((x) => (x - bedMean) ** 2))) : null;
    const fmt = (x) => { const t = Math.round(x) % 1440; return pad(Math.floor(t / 60)) + ":" + pad(t % 60); };
    st = [stat(ms.length ? (mean(ms) / 60).toFixed(1) : "—", "近 30 天平均睡眠（小時）"), stat(bedMean != null ? fmt(bedMean) : "—", "平均上床時間"), stat(sd != null ? "±" + Math.round(sd) : "—", "上床時間差（分）")];
    const dbt = sleepDebt(ymd(new Date()));
    if (dbt && dbt.nights >= 2) st.push(dbt.min > 30 ? note("😴 近 7 晚（" + dbt.nights + " 晚有記錄）比目標 " + sleepGoal() + " 小時少睡 ", elt("b", null, (dbt.min / 60).toFixed(1) + " 小時"), "。睡眠負債可以用幾天提早 30 分鐘上床慢慢還，不建議一次補眠太久。") : note("😴 近 7 晚整體睡眠足夠，沒有睡眠負債 👍"));
    if (sd != null) st.push(note(sd < 30 ? "作息很規律 👍" : sd <= 60 ? "作息還可以，盡量每天固定時間上床。" : "每天上床時間差很多，這比少睡一點更影響精神，試著固定上床時間。"));
  } else if (pastCat === "food") {
    const ks = recent.map((r) => sumNut(r.meals)).filter(Boolean).map((n) => n.kcal), ws = recent.map((r) => r.water || 0).filter((w) => w > 0);
    st = [stat(ks.length ? Math.round(mean(ks)) : "—", "近 30 天平均熱量（大卡）"), stat(ws.length ? mean(ws).toFixed(1) : "—", "平均喝水（杯）"), stat(all.length, "有記錄的天數")];
  } else {
    const ws = all.map((k) => (days.get(k).health || {}).weight).filter(Boolean), mo = recent.map((r) => (r.health || {}).mood).filter(Boolean);
    const ex = recent.filter((r) => { const h = r.health || {}; return h.exercise || (h.workout && h.workout !== "rest"); }).length;
    st = [stat(ws.length ? ws[0] : "—", "最近體重（kg）"), stat(mo.length ? mean(mo).toFixed(1) : "—", "近 30 天平均心情（/5）"), stat(ex, "近 30 天運動天數")];
    st.push(...moodLinks().map((kids) => note(kids)));
  }
  $("past-stats").replaceChildren(...st);
  const list = $("pastlist"); list.innerHTML = "";
  const name = { sleep: "睡眠", food: "飲食", body: "身體狀況" }[pastCat];
  if (!all.length) {
    const p = document.createElement("p"); p.className = "empty"; p.style.marginTop = "14px";
    p.textContent = "還沒有" + name + "的紀錄。填寫後會自動儲存，並出現在這裡。";
    const go = elt("button", { type: "button", className: "btn primary", id: "past-go", textContent: "去記" + name }); go.dataset.go = pastCat;
    list.append(p, go); $("past-more").hidden = true; return;
  }
  const older = all.length - PAST_RECENT;
  all.slice(0, PAST_RECENT).forEach((k) => list.appendChild(pastCard(k, "past")));
  const more = $("past-more"); more.hidden = older <= 0;
  more.textContent = "查看更早的記錄（還有 " + older + " 天）";
}
window.addEventListener("scroll", paintTotop, { passive: true });
$("totop").addEventListener("click", () => {
  const reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  window.scrollTo({ top: 0, behavior: reduce ? "auto" : "smooth" });
});

// ---------- history ----------
const NS = "http://www.w3.org/2000/svg";
const svgEl = (n, a) => { const e = document.createElementNS(NS, n); for (const k in a) e.setAttribute(k, a[k]); return e; };
// Charts, weight, cycle, plan and report live on 過往記錄／週報／運動計畫／身體狀況. On any other page a data change
// only marks them stale; show() draws them when one of those pages opens.
function renderHistory() {
  if (!HISTORY_PAGES.includes(page)) { historyStale = true; return; }
  historyStale = false;
  if (page === "past") renderPast();
  if (page === "older") renderOlder();
  if (page === "nb") renderNotebook();
  // These two live on single pages; show() draws them when that page opens.
  if (page === "plan") renderProgress();
  if (page === "body") renderPattern();
  const today = ymd(new Date());
  const nights = []; for (let i = 13; i >= 0; i--) { const d = shift(today, -i); const r = days.get(d); nights.push({ d, m: r ? sleepMin(r.sleep) : null, q: r && r.sleep ? r.sleep.quality : null }); }
  const withM = nights.filter((n) => n.m != null), withQ = nights.filter((n) => n.q);
  if ($("st-avg")) $("st-avg").textContent = withM.length ? (withM.reduce((a, n) => a + n.m, 0) / withM.length / 60).toFixed(1) : "—";
  if ($("st-q")) $("st-q").textContent = withQ.length ? (withQ.reduce((a, n) => a + n.q, 0) / withQ.length).toFixed(1) : "—";
  if ($("st-days")) $("st-days").textContent = nights.filter((n) => days.has(n.d)).length;

  const W = 340, H = 170, L = 26, R = 6, T = 10, B = 24, maxH = 12;
  const cs = getComputedStyle(document.documentElement);
  const c = (v) => cs.getPropertyValue(v).trim();
  const svg = svgEl("svg", { viewBox: `0 0 ${W} ${H}`, role: "img", "aria-label": "最近 14 晚睡眠時數長條圖" });
  const y = (h) => T + (H - T - B) * (1 - h / maxH);
  [0, 4, 8, 12].forEach((h) => {
    svg.appendChild(svgEl("line", { x1: L, x2: W - R, y1: y(h), y2: y(h), stroke: c("--line"), "stroke-width": 1 }));
    const t = svgEl("text", { x: L - 6, y: y(h) + 4, "text-anchor": "end", "font-size": 10, fill: c("--muted") }); t.textContent = h; svg.appendChild(t);
  });
  const tgt = svgEl("line", { x1: L, x2: W - R, y1: y(7), y2: y(7), stroke: c("--body"), "stroke-width": 1, "stroke-dasharray": "4 3" }); svg.appendChild(tgt);
  const tl = svgEl("text", { x: W - R, y: y(7) - 4, "text-anchor": "end", "font-size": 9, fill: c("--body") }); tl.textContent = "建議 7 小時"; svg.appendChild(tl);
  const bw = (W - L - R) / 14;
  nights.forEach((n, i) => {
    const x = L + i * bw;
    if (n.m != null) {
      const h = Math.min(maxH, n.m / 60);
      svg.appendChild(svgEl("rect", { x: x + bw * 0.18, y: y(h), width: bw * 0.64, height: y(0) - y(h), rx: 3, fill: i === 13 ? c("--night") : c("--night"), opacity: i === 13 ? 1 : 0.7 }));
    }
    if (i % 2 === 1 || i === 13) {
      const t = svgEl("text", { x: x + bw / 2, y: H - 8, "text-anchor": "middle", "font-size": 9, fill: c("--muted") });
      t.textContent = n.d.slice(5).replace("-", "/"); svg.appendChild(t);
    }
  });
  $("chart").innerHTML = ""; $("chart").appendChild(svg);
  renderWeight(); renderCycle(); paintCycleLine(); renderPlan(); renderReport();

}

