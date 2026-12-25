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
