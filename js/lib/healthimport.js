// Apple 健康 sleep import. A Shortcut (「尋找健康樣本」, type 睡眠分析) sends one line per sample:
//   <start>,<end>[,<value>]     e.g. 2026-12-24T23:40:00+08:00,2026-12-25T03:10:00+08:00,核心
// Dates may be ISO 8601 or "YYYY-MM-DD HH:MM"; the separator may be "," "|" or a tab.
// Samples marked awake (清醒 / Awake) are skipped. Overlapping or close (≤ 20 min apart) samples join into one
// sleep, so stage samples (核心/深層/REM) of one night become one segment.
import { ymd, pad } from "./date.js";

const AWAKE = /^(awake|清醒|醒著|醒来|醒來)$/i;
const toDate = (s) => {
  s = s.trim(); if (!s) return null;
  const m = s.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})[ T](\d{1,2}):(\d{2})(?::\d{2})?$/);
  const d = m ? new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]) : new Date(s);
  return isNaN(d) ? null : d;
};

export function parseHealthSleep(text) {
  const segs = [];
  for (const line of String(text || "").split(/\r?\n/)) {
    const parts = line.split(/\s*[,|\t]\s*/); if (parts.length < 2) continue;
    const a = toDate(parts[0]), b = toDate(parts[1]);
    if (!a || !b || b <= a || b - a > 24 * 3600e3) continue;
    if (parts[2] && AWAKE.test(parts[2].trim())) continue;
    segs.push([a, b]);
  }
  segs.sort((x, y) => x[0] - y[0]);
  const out = [];
  for (const [a, b] of segs) {
    const last = out[out.length - 1];
    if (last && a - last[1] <= 20 * 60e3) { if (b > last[1]) last[1] = b; } else out.push([a, b]);
  }
  return out;
}

const hm = (d) => pad(d.getHours()) + ":" + pad(d.getMinutes());
// Groups sleeps by the day they ended on. Per day the longest sleep of 3 h+ is the main sleep (bed/wake);
// the rest are naps. Returns Map day → { bed?, wake?, mainMin?, naps: [{ start, end, min }] }.
export function sleepByDay(segs) {
  const by = new Map();
  for (const [a, b] of segs) { const k = ymd(b); (by.get(k) || by.set(k, []).get(k)).push([a, b]); }
  const out = new Map();
  for (const [k, list] of by) {
    const mins = list.map(([a, b]) => Math.round((b - a) / 60e3));
    let best = -1; mins.forEach((m, i) => { if (m >= 180 && (best < 0 || m > mins[best])) best = i; });
    const r = { naps: [] };
    list.forEach(([a, b], i) => {
      if (i === best) { r.bed = hm(a); r.wake = hm(b); r.mainMin = mins[i]; }
      else r.naps.push({ start: hm(a), end: hm(b), min: mins[i] });
    });
    out.set(k, r);
  }
  return out;
}

// Health Connect (Android app, HealthSleepPlugin.kt) gives [{ start, end }] with ISO times and offsets; as
// "start,end" lines they go through the same import as Apple 健康. Bad or empty entries are left out.
export function hcLines(sessions) {
  return (Array.isArray(sessions) ? sessions : [])
    .filter((s) => s && typeof s.start === "string" && typeof s.end === "string" && !isNaN(new Date(s.start)) && new Date(s.end) > new Date(s.start))
    .sort((a, b) => new Date(a.start) - new Date(b.start))
    .map((s) => s.start + "," + s.end).join("\n");
}
