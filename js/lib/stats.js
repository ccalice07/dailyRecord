// Small calculations used by the 過往記錄 and 身體狀況 pages.
import { shift, sleepMin } from "./date.js";

// 動作進步: parse "4kg×12" / "3x10 8kg" / "12下" into weight (kg) and reps. With several "×n" the largest n is reps.
export function parseSet(v) {
  const t = String(v || "").replace(/，/g, ",").toLowerCase();
  const kg = t.match(/(\d+(?:\.\d+)?)\s*(?:kg|公斤)/);
  let reps = null; const m = t.match(/[x×*]\s*(\d+)/g);
  if (m) reps = Math.max(...m.map((x) => Number(x.replace(/[^\d]/g, ""))));
  else { const r = t.match(/(\d+)\s*(?:下|次|reps?)/); if (r) reps = Number(r[1]); }
  return kg || reps ? { kg: kg ? Number(kg[1]) : null, reps } : null;
}

// 睡眠負債: Σ(goal − slept) over the 7 nights ending on `end` that have a recorded sleep; null with none.
export function sleepDebtOf(days, end, goalMin) {
  let net = 0, n = 0;
  for (let i = 0; i < 7; i++) { const r = days.get(shift(end, -i)); const m = r ? sleepMin(r.sleep) : null; if (m == null) continue; n++; net += goalMin - m; }
  return n ? { min: net, nights: n } : null;
}

// 異常提醒 on the home page, for the 7 days ending on `today`:
// - weight: newest vs the oldest weigh-in in that window differs by more than 2% (at least 2 weigh-ins, 2+ days apart);
// - sleep: the last 3 recorded nights in a row (today, yesterday, the day before) were each under 5 h.
// Returns [{ kind, text }]. The thresholds are general guidance, not a diagnosis.
export function anomalies(days, today) {
  const out = [];
  const ks = []; for (let i = 6; i >= 0; i--) ks.push(shift(today, -i));
  const w = ks.map((k) => [k, ((days.get(k) || {}).health || {}).weight]).filter(([, v]) => typeof v === "number" && v > 0);
  if (w.length >= 2 && w[0][0] !== w[w.length - 1][0] && ks.indexOf(w[w.length - 1][0]) - ks.indexOf(w[0][0]) >= 2) {
    const a = w[0][1], b = w[w.length - 1][1], pct = (b - a) / a * 100;
    if (Math.abs(pct) > 2) out.push({ kind: "weight", text: "體重 " + (ks.indexOf(w[w.length - 1][0]) - ks.indexOf(w[0][0])) + " 天內" + (pct > 0 ? "增加" : "減少") + " " + Math.abs(b - a).toFixed(1) + " kg（" + Math.abs(pct).toFixed(1) + "%），比一般波動大，留意飲食、水分和身體狀況" });
  }
  const last3 = [0, 1, 2].map((i) => { const r = days.get(shift(today, -i)); return r ? sleepMin(r.sleep) : null; });
  if (last3.every((m) => m != null && m < 300)) out.push({ kind: "sleep", text: "連續 3 晚睡不到 5 小時（" + last3.slice().reverse().map((m) => (m / 60).toFixed(1)).join("、") + " 小時），今晚試著早點休息" });
  return out;
}

// A day counts toward the weekly workout goal when a workout other than rest was logged, or exercise minutes.
export function isActiveDay(rec) {
  const h = (rec && rec.health) || {};
  return !!((h.workout && h.workout !== "rest") || h.exercise > 0);
}
// Active days in the 7 days from monday (YYYY-MM-DD), up to and including `upto` when given.
export function activeDaysOfWeek(days, monday, upto) {
  let n = 0;
  for (let i = 0; i < 7; i++) {
    const d = shift(monday, i);
    if (upto && d > upto) break;
    if (isActiveDay(days.get(d))) n++;
  }
  return n;
}
