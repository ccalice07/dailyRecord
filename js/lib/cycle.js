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
