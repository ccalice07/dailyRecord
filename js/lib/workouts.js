// 健康日誌 — training types and their exercises, editable on the 運動計畫 page (profile.workouts).
// A list in display order: { id, name, min, strength, ex: [{ name, target, note }], off? }. Deleted types keep a
// row with off: true so past days that logged them still show their name. 休息 (id "rest") always stays.
export const DEFAULT_WORKOUTS = [
  { id: "A", name: "肌力 A", full: "肌力 A：上半身＋核心", min: 45, strength: true, ex: [
    { name: "伏地挺身", target: "3×8–12", note: "跪姿或手撐桌子做斜板" }, { name: "啞鈴划船", target: "3×10–12／邊", note: "2–4 kg 啞鈴或裝水寶特瓶" },
    { name: "啞鈴肩推", target: "3×10", note: "坐姿做" }, { name: "滑輪／彈力帶下拉", target: "3×12", note: "" }, { name: "平板支撐", target: "3×20–40 秒", note: "先從跪姿開始" }] },
  { id: "B", name: "肌力 B", full: "肌力 B：全身", min: 45, strength: true, ex: [
    { name: "高腳杯深蹲", target: "3×10–12", note: "" }, { name: "臀推", target: "3×12", note: "" }, { name: "羅馬尼亞硬舉", target: "3×10", note: "用啞鈴" },
    { name: "啞鈴臥推", target: "3×10", note: "躺地上也行" }, { name: "死蟲式", target: "3×10／邊", note: "" }] },
  { id: "cardio", name: "輕鬆有氧", full: "輕鬆有氧：快走、騎車、游泳", min: 25, strength: false, ex: [] },
  { id: "stretch", name: "散步伸展", full: "散步或伸展", min: 20, strength: false, ex: [] },
  { id: "rest", name: "休息", full: "休息", min: 0, strength: false, ex: [] },
];
export const WK_LIMITS = { types: 12, name: 12, ex: 15, exName: 30, target: 20, note: 40, min: 300 };
const ID_RE = /^[A-Za-z0-9]{1,16}$/;
const text = (v, n) => (typeof v === "string" ? v.replace(/[\u0000-\u001f\u007f]/g, " ").trim().slice(0, n) : "");

// Checks and trims a stored or edited list. Returns null when nothing usable is left (callers fall back to the
// defaults). A default's "full" description is kept only while its name is unchanged.
export function cleanWorkouts(list, defaults = DEFAULT_WORKOUTS) {
  if (!Array.isArray(list)) return null;
  const seen = new Set(), out = [];
  for (const t of list.slice(0, 40)) {
    if (!t || typeof t !== "object" || !ID_RE.test(t.id) || seen.has(t.id)) continue;
    const name = text(t.name, WK_LIMITS.name); if (!name) continue;
    seen.add(t.id);
    const def = defaults.find((d) => d.id === t.id);
    const min = Number.isFinite(+t.min) ? Math.max(0, Math.min(WK_LIMITS.min, Math.round(+t.min))) : 0;
    const strength = t.strength === true && t.id !== "rest";
    const ex = !strength || !Array.isArray(t.ex) ? [] : t.ex.slice(0, WK_LIMITS.ex)
      .map((e) => e && typeof e === "object" ? { name: text(e.name, WK_LIMITS.exName), target: text(e.target, WK_LIMITS.target), note: text(e.note, WK_LIMITS.note) } : null)
      .filter((e) => e && e.name);
    const row = { id: t.id, name, min: t.id === "rest" ? 0 : min, strength, ex };
    if (def && def.full && def.name === name) row.full = def.full;
    if (t.off === true && t.id !== "rest") row.off = true;
    out.push(row);
  }
  if (!out.some((t) => !t.off && t.id !== "rest")) return null;
  if (!seen.has("rest")) out.push({ ...defaults.find((d) => d.id === "rest"), ex: [] });
  const live = out.filter((t) => !t.off);
  if (live.length > WK_LIMITS.types) return null;
  return out;
}
// Problems that stop the editor from saving, in words for the user (empty when fine).
export function workoutProblems(list) {
  const live = list.filter((t) => !t.off), names = new Set(), out = [];
  live.forEach((t, i) => {
    const n = (t.name || "").trim();
    if (!n) out.push("第 " + (i + 1) + " 個訓練項目沒有名稱");
    else if (names.has(n)) out.push("「" + n + "」重複了"); else names.add(n);
    if (n.length > WK_LIMITS.name) out.push("「" + n + "」名稱太長（最多 " + WK_LIMITS.name + " 字）");
    const exNames = new Set();
    (t.strength ? t.ex : []).forEach((e) => { const en = (e.name || "").trim(); if (en && exNames.has(en)) out.push("「" + n + "」裡的「" + en + "」重複了"); exNames.add(en); });
  });
  if (!live.some((t) => t.id !== "rest")) out.push("至少要留一個運動項目");
  if (live.length > WK_LIMITS.types) out.push("最多 " + WK_LIMITS.types + " 個訓練項目");
  return out;
}
// A week (getDay() order) where every day names a type that is still in use; anything else becomes 休息.
export function cleanWeekPlan(plan, list, fallback) {
  const ok = new Set(list.filter((t) => !t.off).map((t) => t.id));
  return fallback.map((d, i) => (Array.isArray(plan) && ok.has(plan[i]) ? plan[i] : ok.has(d) ? d : "rest"));
}
