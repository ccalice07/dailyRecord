// 健康日誌 — helpers, state, builders and form fields.
// Loaded by index.html as a classic script; all files share one global scope.
const $ = (id) => document.getElementById(id);
// elt("p", { className: "x" }, "text", elt("b", null, "bold")): build DOM without HTML strings, so text from
// records (symptom names, notes) is never parsed as HTML. Children: strings, numbers, nodes or arrays of them;
// null / false / "" are skipped.
function elt(tag, props, ...kids) {
  const node = Object.assign(document.createElement(tag), props || {});
  node.append(...kids.flat(Infinity).filter((k) => k != null && k !== false && k !== "").map((k) => typeof k === "number" ? String(k) : k));
  return node;
}
const WEEK = ["週日","週一","週二","週三","週四","週五","週六"];
const QUAL = ["很差","差","普通","好","很好"];
const MOOD = ["很低落","低落","普通","不錯","很好"];
const ENERGY = ["很累","累","普通","有精神","很有活力"];
const SYMPTOMS = ["頭痛","胃不舒服","腹瀉/便秘","疲倦","肌肉痠痛","過敏","感冒","失眠","經期","焦慮"];

// pad, ymd, parse, shift, diffDays, mean, sleepMin come from js/lib/date.js (an ES module that runs first).
const blank = () => ({ sleep: {}, meals: [], health: { symptoms: [] }, water: 0 });
const clone = (o) => JSON.parse(JSON.stringify(o || blank()));
const fmtH = (m) => Math.floor(m / 60) + " 小時 " + (m % 60) + " 分";

let mode = "local", col = null;
const DAY_LIMIT = 400; // days kept in the live view (boot.js); backup reads past it
const days = new DayMap(); // js/lib/daymap.js: a Map with cached sortedKeys() and range(from, to)
let cur = ymd(new Date());
let draft = blank(), dirty = false, saving = false;
// draftBase: the saved record the current draft started from; doSave merges against it (merge3 in js/lib/merge.js).
let draftBase = null;

// ---------- errors ----------
// reportError(where, e, msg): every caught error goes through here. It keeps the last 30 in localStorage
// (shown under 目標與設定 → 隱私與資料管理 → 錯誤紀錄) and, when msg is given, tells the user in a toast.
// Errors that don't affect the user's data (a theme preference that can't be stored) pass no msg.
const APP_VERSION = "2026-12-26"; // shown in error reports; bump with sw.js VERSION
const ERR_KEY = "dailyRecord.errors";
function readErrors() { try { const a = JSON.parse(localStorage.getItem(ERR_KEY) || "[]"); return Array.isArray(a) ? a : []; } catch (e) { return []; } }
function reportError(where, e, msg) {
  const text = e && (e.message || e.code) ? String(e.message || e.code) : String(e);
  if (typeof console !== "undefined") console.warn("[健康日誌] " + where + ": " + text);
  try { const a = readErrors(); a.push({ at: new Date().toISOString(), where, error: text.slice(0, 300) }); localStorage.setItem(ERR_KEY, JSON.stringify(a.slice(-30))); } catch (x) { /* storage full or blocked: console only */ }
  if (msg) toast(msg);
}
let toastTimer = null;
// ---------- quiet status: the header status and the bottom save bar only show when something needs attention ----------
// Code keeps writing their text as before (tests and screen readers read it); these observers decide visibility.
// Header: only connection problems. Save bar: a save failure, the undo bar or the retry button stay until resolved;
// other one-off messages (nap added, timer cancelled, merged with another device…) show for 4 seconds.
const STATUS_SHOW = ["暫時連不上，資料可能不是最新", "同步中斷，請重新開啟頁面", "無法存取紀錄"];
const SAVE_QUIET = ["還沒有變更", "已自動儲存 ✓", "編輯中，會自動儲存…", "儲存中…", "這天還沒有紀錄，填了就會自動儲存"];
let saveBarTimer = null;
// The English interface rewrites these texts in place (startI18n): compare with both versions.
const inList = (list, t) => list.includes(t) || list.some((x) => typeof translateText === "function" && translateText(x, "en") === t);
function paintQuiet() {
  $("status").hidden = !inList(STATUS_SHOW, $("status").textContent.trim());
  const text = $("savemsg").textContent.trim(), sticky = !$("undo").hidden || !$("save").hidden || $("savemsg").classList.contains("bad");
  clearTimeout(saveBarTimer);
  if (sticky) { $("savebar").hidden = false; return; }
  if (!text || inList(SAVE_QUIET, text)) { $("savebar").hidden = true; return; }
  $("savebar").hidden = false;
  saveBarTimer = setTimeout(() => { if ($("undo").hidden && $("save").hidden) $("savebar").hidden = true; }, 4000);
}
{
  const ob = new MutationObserver(paintQuiet), opt = { childList: true, characterData: true, subtree: true };
  ob.observe($("status"), opt); ob.observe($("savemsg"), { ...opt, attributes: true, attributeFilter: ["class"] });
  ob.observe($("undo"), { attributes: true, attributeFilter: ["hidden"] }); ob.observe($("save"), { attributes: true, attributeFilter: ["hidden"] });
}
function toast(msg) {
  const t = document.getElementById("toast"); if (!t) return;
  t.textContent = msg; t.hidden = false; clearTimeout(toastTimer); toastTimer = setTimeout(hideToast, 5000);
}
// Also called when the user moves to another page: the message is about the page they left and covers buttons.
function hideToast() { const t = document.getElementById("toast"); if (t) t.hidden = true; }

// ---------- local fallback ----------
// One localStorage key per day (dailyRecord.day.YYYY-MM-DD), so a save rewrites only the days that changed
// (DayMap tracks them) instead of serializing every day. LKEY is the old single-blob format: it is read once,
// split into day keys and removed.
const LKEY = "dailyRecord.days", DKEY = "dailyRecord.day.";
const loadLocal = () => { try {
  // store (js/lock.js) is localStorage, or its decrypted copy when the PIN lock is on
  const old = store.get(LKEY);
  if (old) { const o = JSON.parse(old) || {}; Object.entries(o).forEach(([k, v]) => store.set(DKEY + k, JSON.stringify(v))); store.remove(LKEY); }
  for (const k of store.keys()) if (k.startsWith(DKEY)) days.set(k.slice(DKEY.length), JSON.parse(store.get(k)));
  days.takeTouched();
} catch (e) { reportError("loadLocal", e, "這支手機上的紀錄讀不出來，請到「資料備份」檢查"); } };
const saveLocal = () => { const todo = [...days.takeTouched()]; try {
  while (todo.length) { const k = todo[0]; if (days.has(k)) store.set(DKEY + k, JSON.stringify(days.get(k))); else store.remove(DKEY + k); todo.shift(); }
  return true; } catch (e) { todo.forEach((k) => days.touch(k)); /* retried on the next save */ reportError("saveLocal", e); return false; } };

// ---------- builders ----------
function scale(el, labels, get, set) {
  el.innerHTML = "";
  labels.forEach((t, i) => {
    const b = document.createElement("button"); b.type = "button"; b.textContent = t;
    b.addEventListener("click", () => { set(get() === i + 1 ? null : i + 1); markDirty(); paintScales(); });
    el.appendChild(b);
  });
  el._get = get;
}
function paintScale(el) { const v = el._get(); [...el.children].forEach((b, i) => b.setAttribute("aria-pressed", v === i + 1 ? "true" : "false")); }
function paintScales() { ["sleepq", "mood", "energy"].forEach((id) => paintScale($(id))); paintSymptoms(); paintMoodNote(); }
// 心情小記 appears on low days (or once written); 3 low days in a row show a gentle support note.
function paintMoodNote() {
  const h = draft.health || {};
  $("moodnote-wrap").hidden = !((h.mood && h.mood <= 2) || h.moodNote);
  const recent = days.sortedKeys().filter((k) => k < cur && (days.get(k).health || {}).mood).slice(-2).map((k) => days.get(k).health.mood);
  const seq = h.mood ? [...recent, h.mood] : [];
  $("cheer").hidden = !(seq.length >= 3 && seq.every((v) => v <= 2));
}

scale($("sleepq"), QUAL, () => draft.sleep.quality ?? null, (v) => draft.sleep.quality = v);
scale($("mood"), MOOD, () => draft.health.mood ?? null, (v) => draft.health.mood = v);
scale($("energy"), ENERGY, () => draft.health.energy ?? null, (v) => draft.health.energy = v);

SYMPTOMS.forEach((s) => {
  const b = document.createElement("button"); b.type = "button"; b.textContent = s;
  b.addEventListener("click", () => {
    const arr = draft.health.symptoms || (draft.health.symptoms = []);
    const i = arr.indexOf(s); i >= 0 ? arr.splice(i, 1) : arr.push(s);
    markDirty(); paintSymptoms();
  });
  $("symptoms").appendChild(b);
});
function paintSymptoms() { const arr = draft.health.symptoms || []; [...$("symptoms").children].forEach((b) => b.setAttribute("aria-pressed", arr.includes(b.textContent) ? "true" : "false")); paintMoreSum(); }
function paintMoreSum() {
  const arr = draft.health.symptoms || [], note = draft.health.note;
  $("h-more-sum").textContent = [arr.join("・"), note ? "有備註" : ""].filter(Boolean).join("・") || "還沒記";
}

// ---------- text/number fields ----------
const FIELDS = [
  ["bed", "sleep", "bed"], ["wake", "sleep", "wake"], ["wakeups", "sleep", "wakeups", true], ["nap", "sleep", "nap", true], ["sleepnote", "sleep", "note"],
  ["weight", "health", "weight", true], ["exercise", "health", "exercise", true], ["healthnote", "health", "note"], ["moodnote", "health", "moodNote"],
];
FIELDS.forEach(([id, grp, key, isNum]) => {
  $(id).addEventListener("input", () => {
    const v = $(id).value;
    if (v === "") delete draft[grp][key]; else draft[grp][key] = isNum ? Number(v) : v;
    markDirty(); if (grp === "sleep") paintDuration(); if (id === "healthnote") paintMoreSum(); if (id === "exercise") paintWkSum();
  });
});
function paintDuration() {
  const m = sleepMin(draft.sleep), el = $("duration");
  el.innerHTML = "";
  const n = document.createElement("span"); n.className = "num";
  const s = document.createElement("small");
  if (m == null) { n.textContent = "—"; s.textContent = "填上床和起床時間會自動算睡眠時數"; }
  else { n.textContent = (m / 60).toFixed(1); s.textContent = "小時（" + fmtH(m) + "）"; }
  el.append(n, s);
}

// ---------- profile / advice meta docs (ids start with "_", filtered out of the day list) ----------
let profile = {}, advice = null, metaLoaded = false;
// 生理性別 decides whether cycle tracking exists at all. Older journals without it but with period days count as 女性.
function sexOf() {
  if (profile && (profile.sex === "f" || profile.sex === "m")) return profile.sex;
  for (const r of days.values()) if (r.period && r.period.flow >= 1) return "f";
  return null;
}
const cycleOn = () => sexOf() === "f" && !(profile && profile.cycleOff);
function paintCycleMode() {
  const sx = sexOf();
  document.documentElement.classList.toggle("nocycle", !cycleOn());
  $("sex-ask").hidden = !(metaLoaded && sx === null && !profile.introDone); // skipped in the intro: not asked twice, it is in 目標與設定
  $("pf-cycle-wrap").hidden = sx !== "f";
  document.querySelectorAll("[data-sex]").forEach((b) => b.setAttribute("aria-pressed", b.dataset.sex === sx && profile.sex ? "true" : "false"));
}
async function setSex(sx) {
  const next = { ...profile, sex: sx };
  try { await setMeta("profile", next); } catch (e) { reportError("setSex", e, "設定沒存起來，請檢查網路後再選一次"); }
  profile = next;
  paintCycleMode(); renderCycle(); paintHome(); renderHistory(); renderReport(); paintSettings();
}
document.addEventListener("click", (e) => { const b = e.target.closest("[data-sex]"); if (b) setSex(b.dataset.sex); });
// ---------- AI: consent before the first send, then one place for every call to Claude ----------
// profile.aiConsent: true = agreed, false = turned off in settings, missing = never asked.
// window.__testSkipIntro (set only by tests/helpers.js) counts as agreed, so older tests don't meet the sheet.
let aiDeclined = false, aiAsking = null;
const aiAgreed = () => profile.aiConsent === true || (profile.aiConsent === undefined && !!window.__testSkipIntro);
function aiConsent(what, auto) {
  if (aiAgreed()) return Promise.resolve(true);
  if (auto && (aiDeclined || profile.aiConsent === false)) return Promise.resolve(false); // automatic calls never re-ask
  if (aiAsking) return aiAsking;
  const box = $("aiask"), back = document.activeElement;
  $("aiask-what").textContent = what;
  box.hidden = false; $("aiask-yes").focus();
  aiAsking = new Promise((resolve) => {
    const done = async (yes) => {
      box.hidden = true; aiAsking = null; $("aiask-yes").onclick = $("aiask-no").onclick = null;
      if (back && back.focus) back.focus({ preventScroll: true });
      if (!yes) { aiDeclined = true; resolve(false); return; }
      const next = { ...profile, aiConsent: true };
      try { await setMeta("profile", next); } catch (e) { reportError("aiConsent", e); } // still agreed for this visit
      profile = next; paintSettings(); resolve(true);
    };
    $("aiask-yes").onclick = () => done(true); $("aiask-no").onclick = () => done(false);
  });
  return aiAsking;
}
// askAI(prompt, opts, what, auto): sample.json() after checking Claude is there and the user agreed.
// what: the data sent, in words, for the consent sheet. auto: started by the app, not a button press.
// Throws { code: "unavailable" | "declined" | a sample error code }; aiErrText() turns it into a message.
async function askAI(prompt, opts, what, auto) {
  const fail = (code) => Object.assign(new Error(code), { code });
  if (!sample) throw fail("unavailable");
  if (!(await aiConsent(what, auto))) throw fail("declined");
  return sample.json(prompt, opts);
}
function aiErrText(e, failed) {
  const c = e && e.code;
  return c === "unavailable" ? "目前無法使用 Claude（需要在 claude.ai 登入並允許），請稍後再試"
    : c === "declined" ? "沒有同意使用 AI，可以手動記錄。要使用的話，到「設定 → 隱私與資料管理」打勾"
    : c === "not_granted" ? "未允許使用 Claude，可以手動記錄"
    : c === "rate_limited" ? "目前使用量已達上限，請稍後再試"
    : c === "image_rejected" ? "這張照片的格式無法讀取，請換一張"
    : failed || "產生失敗，請檢查網路後再試一次";
}
document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !$("aiask").hidden) $("aiask-no").click(); });
// 訪客試用 ended (js/signin.js): records can be read, backed up and deleted, but not added. trialRefuse() there.
let trialOver = false;
async function getMeta(name) {
  if (mode === "db") { const s = await col.doc("_" + name).get(); return s.exists ? s.data() : null; }
  try { return JSON.parse(store.get("dailyRecord._" + name) || "null"); } catch (e) { return null; }
}
async function setMeta(name, obj) {
  if (mode === "db") await col.doc("_" + name).set(obj);
  else store.set("dailyRecord._" + name, JSON.stringify(obj)); // throws when storage is full; callers report it
}
// Upgrades stored days to SCHEMA_VERSION (js/lib/migrate.js) once, then records the version in _schema.
// No _schema yet: an account with no days starts at the current version; one with days starts at 0.
async function runMigrations() {
  try {
    const st = await getMeta("schema");
    const from = st && Number.isFinite(st.v) ? st.v : days.size ? 0 : SCHEMA_VERSION;
    if (from >= SCHEMA_VERSION) { if (!st) await setMeta("schema", { v: SCHEMA_VERSION }); return; }
    const changed = migrateDays(days, from);
    for (const k of changed) { const r = days.get(k); days.touch(k); if (mode === "db") await col.doc(k).set(r); } // edited in place: mark it for saveLocal
    if (mode !== "db" && changed.size && !saveLocal()) throw new Error("local storage full");
    await setMeta("schema", { v: SCHEMA_VERSION });
  } catch (e) { reportError("migrate", e); } // retried on the next open; the app still reads old formats
}
async function loadMeta() {
  const metaErr = (e) => reportError("loadMeta", e, "部分設定讀取失敗，重新整理頁面再試一次");
  try { profile = (await getMeta("profile")) || {}; } catch (e) { metaErr(e); }
  await runMigrations();
  try { advice = await getMeta("advice"); } catch (e) { metaErr(e); }
  try { wkAdvice = await getMeta("workoutAdvice"); } catch (e) { metaErr(e); }
  try { const rp = await getMeta("reports"); reports = rp && rp.weeks && typeof rp.weeks === "object" ? rp : { weeks: {} }; } catch (e) { metaErr(e); }
  renderReport(); paintWater();
  renderWkAdvice();
  try { const ib = await getMeta("inbody"); inbody = ib && Array.isArray(ib.entries) ? ib.entries.filter((e) => e && /^\d{4}-\d{2}-\d{2}$/.test(e.date)) : []; } catch (e) { metaErr(e); }
  metaLoaded = true;
  renderWeight(); renderAdvice(); renderCycle(); renderInbody(); paintLastWeight(); renderPlan(); paintWorkout(); paintCycleMode(); paintHome();
  maybeTerms(); // 使用者條款 once, then the first-visit intro (js/terms.js, js/intro.js)
}
