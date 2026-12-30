// Menstrual cycle maths over a Map of "YYYY-MM-DD" → day record.
import { shift, diffDays, mean } from "./date.js";

const flowOf = (days, k) => ((days.get(k) || {}).period || {}).flow;

// A period start is a day with flow >= 2 (少量) and no such day in the 10 days before it.
// Its length counts consecutive days with flow >= 1 (at most 15).
export function findPeriods(days) {
  const heavy = [...days.keys()].filter((k) => flowOf(days, k) >= 2).sort(), set = new Set(heavy);
  const starts = heavy.filter((k) => { for (let i = 1; i <= 10; i++) if (set.has(shift(k, -i))) return false; return true; });
  const lens = starts.map((s) => { let n = 0, d = s; while (flowOf(days, d) >= 1 && n < 15) { n++; d = shift(d, 1); } return n; });
  return { starts, lens };
}

// Where asOf falls in the cycle, given the periods from findPeriods. Gaps outside 21–45 days are ignored
// (a missed record would otherwise double a cycle); with no measured gap the cycle is assumed 28 days.
export function cycleAt(periods, asOf, bleedingToday) {
  let n = 0; while (n < periods.starts.length && periods.starts[n] <= asOf) n++;
  if (!n) return null;
  const starts = periods.starts.slice(0, n), lens = periods.lens.slice(0, n);
  const gaps = []; for (let i = 1; i < starts.length; i++) { const g = diffDays(starts[i - 1], starts[i]); if (g >= 21 && g <= 45) gaps.push(g); }
  const roundMean = (a) => Math.round(mean(a));
  const rg = gaps.slice(-6), rl = lens.slice(-6).filter((x) => x >= 2 && x <= 10);
  const cycleLen = rg.length ? roundMean(rg) : 28, periodLen = rl.length ? roundMean(rl) : 5;
  const last = starts[starts.length - 1], day = diffDays(last, asOf) + 1, ovu = cycleLen - 14;
  const phase = day <= periodLen || bleedingToday ? "月經期" : day < ovu - 1 ? "濾泡期" : day <= ovu + 1 ? "排卵期" : day <= cycleLen ? "黃體期" : "延遲";
  const next = shift(last, cycleLen);
  return { starts, lens, gaps: rg, cycleLen, periodLen, day, phase, next, untilNext: diffDays(asOf, next), measured: rg.length > 0 };
}

// The four phases of the current cycle as date ranges, using the same day boundaries as cycleAt.
// A phase that gets no days (a short cycle with a long period) is left out.
export function cyclePhases(ci) {
  if (!ci || !ci.starts || !ci.starts.length) return [];
  const start = ci.starts[ci.starts.length - 1], ovu = ci.cycleLen - 14;
  const spans = [["月經期", 1, ci.periodLen], ["濾泡期", ci.periodLen + 1, ovu - 2], ["排卵期", Math.max(ovu - 1, ci.periodLen + 1), ovu + 1],
    ["黃體期", Math.max(ovu + 2, ci.periodLen + 1), ci.cycleLen]];
  return spans.filter(([, a, b]) => b >= a).map(([phase, a, b]) => ({ phase, fromDay: a, toDay: b, from: shift(start, a - 1), to: shift(start, b - 1), days: b - a + 1 }));
}

// Up to three reminders for today, from the phase and what was logged today. Each is { why, text }: why says which
// record it comes from. ctx: { sleepH, symptoms[], pain 0–4, energy 1–5, mood 1–5, water, waterGoal, hour,
// nut: { sodium, fiber, n } } — any of them may be missing.
export const CY_SODIUM_HIGH = 2300, CY_FIBER_LOW = 10, CY_SLEEP_SHORT = 6;
const PAIN_WORD = ["", "輕微", "中度", "嚴重", "非常嚴重"];
export function cycleDayTips(phase, ctx = {}) {
  const out = [], has = (s) => Array.isArray(ctx.symptoms) && ctx.symptoms.includes(s);
  const late = phase === "排卵期" || phase === "黃體期", period = phase === "月經期";
  if (period && ctx.pain >= 2) out.push({ why: "記錄了經痛：" + PAIN_WORD[Math.min(ctx.pain, 4)],
    text: "熱敷下腹、做骨盆伸展，避免冰冷飲食；痛到影響生活、或一次比一次痛，建議就醫檢查。" });
  if (ctx.sleepH != null && ctx.sleepH < CY_SLEEP_SHORT) out.push({ why: "昨晚睡 " + (Math.round(ctx.sleepH * 10) / 10) + " 小時",
    text: (period || phase === "黃體期" ? "這個時期本來就容易累，" : "") + "今晚提早 30 分鐘上床，下午以後避免咖啡和茶。" });
  if (ctx.energy != null && ctx.energy <= 2) out.push({ why: "精神比較差",
    text: period ? "經期會流失鐵質，多吃紅肉、深綠色蔬菜或豆類，搭配芭樂、柑橘幫助吸收；運動改成散步或伸展。" : "今天把運動強度降低，散步或伸展就好，讓身體恢復。" });
  if (phase === "黃體期" && ((ctx.mood != null && ctx.mood <= 2) || has("焦慮"))) out.push({ why: has("焦慮") ? "記錄了焦慮" : "心情比較低落",
    text: "經前荷爾蒙下降，情緒起伏很常見：出門走走、曬太陽、三餐規律，少喝含咖啡因的飲料。" });
  if (late && has("失眠")) out.push({ why: "記錄了失眠", text: "這個時期體溫偏高、比較難入睡：房間保持涼爽，睡前一小時少滑手機。" });
  if (has("頭痛")) out.push({ why: "記錄了頭痛", text: "多喝水、三餐不要跳過；如果常在經期前後頭痛，可以持續記錄，看醫師時一起說明。" });
  if ((period || phase === "黃體期") && (has("胃不舒服") || has("腹瀉/便秘"))) out.push({ why: "記錄了腸胃不適",
    text: "這個時期的荷爾蒙會影響腸胃：吃溫熱、好消化的食物，纖維和水分要足夠。" });
  const nut = ctx.nut || {};
  if (late && nut.sodium > CY_SODIUM_HIGH) out.push({ why: "今天鈉約 " + Math.round(nut.sodium) + " mg",
    text: "這個時期容易水腫，下一餐吃清淡一點、少喝湯，多喝水幫助代謝。" });
  else if (late && nut.n >= 2 && nut.fiber < CY_FIBER_LOW) out.push({ why: "今天纖維約 " + Math.round(nut.fiber) + " g",
    text: "多補一份蔬菜或全穀（糙米、燕麥、地瓜），幫助排便、穩定血糖和食慾。" });
  if (ctx.hour >= 15 && ctx.waterGoal > 0 && (ctx.water || 0) < ctx.waterGoal / 2) out.push({ why: "今天喝了 " + (ctx.water || 0) + "／" + ctx.waterGoal + " 杯",
    text: (late ? "這個時期更容易水腫和便秘，" : "") + "接下來每 1–2 小時喝一杯水。" });
  return out.slice(0, 3);
}
