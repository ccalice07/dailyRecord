// 健康日誌 — helpers, state, builders and form fields.
// Loaded by index.html as a classic script; all files share one global scope.
const $ = (id) => document.getElementById(id);
const WEEK = ["週日","週一","週二","週三","週四","週五","週六"];
const QUAL = ["很差","差","普通","好","很好"];
const MOOD = ["很低落","低落","普通","不錯","很好"];
const ENERGY = ["很累","累","普通","有精神","很有活力"];
const SYMPTOMS = ["頭痛","胃不舒服","腹瀉/便秘","疲倦","肌肉痠痛","過敏","感冒","失眠","經期","焦慮"];

const pad = (n) => String(n).padStart(2, "0");
// Average of a list of numbers; null for an empty list.
const mean = (a) => a.length ? a.reduce((x, y) => x + y, 0) / a.length : null;
const ymd = (d) => d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
const parse = (s) => { const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d); };
const shift = (s, n) => { const d = parse(s); d.setDate(d.getDate() + n); return ymd(d); };
const blank = () => ({ sleep: {}, meals: [], health: { symptoms: [] }, water: 0 });
const clone = (o) => JSON.parse(JSON.stringify(o || blank()));
const sleepMin = (s) => {
  if (!s || !s.bed || !s.wake) return null;
  const [bh, bm] = s.bed.split(":").map(Number), [wh, wm] = s.wake.split(":").map(Number);
  let m = (wh * 60 + wm) - (bh * 60 + bm); if (m <= 0) m += 1440; return m;
};
const fmtH = (m) => Math.floor(m / 60) + " 小時 " + (m % 60) + " 分";

let mode = "local", col = null;
const DAY_LIMIT = 400; // days kept in the live view (boot.js); backup reads past it
const days = new Map();
let cur = ymd(new Date());
let draft = blank(), dirty = false, saving = false;

// ---------- local fallback ----------
const LKEY = "dailyRecord.days";
const loadLocal = () => { try { const o = JSON.parse(localStorage.getItem(LKEY) || "{}"); Object.entries(o).forEach(([k, v]) => days.set(k, v)); } catch (e) {} };
const saveLocal = () => { try { localStorage.setItem(LKEY, JSON.stringify(Object.fromEntries(days))); return true; } catch (e) { return false; } };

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
  const recent = [...days.keys()].filter((k) => k < cur && (days.get(k).health || {}).mood).sort().slice(-2).map((k) => days.get(k).health.mood);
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
// 症狀和備註 stay folded unless the day already has some.
function paintMoreSum() {
  const arr = draft.health.symptoms || [], note = draft.health.note;
  $("h-more-sum").textContent = [arr.join("、"), note ? "有備註" : ""].filter(Boolean).join("・") || "沒有";
  return arr.length > 0 || !!note;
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
    markDirty(); if (grp === "sleep") paintDuration(); if (id === "healthnote") paintMoreSum();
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

