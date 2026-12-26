// 健康日誌 — CSV export: one row per day, for a coach, a dietitian or a spreadsheet. Pure: tested in
// tests/unit/csv.test.mjs. Starts with a UTF-8 BOM so Excel opens the Chinese headers correctly.
import { sleepMin } from "./date.js";

export const CSV_COLUMNS = ["日期", "睡眠（小時）", "睡眠品質（1-5）", "熱量（大卡）", "蛋白質（g）", "喝水（杯）", "體重（kg）", "運動（分鐘）", "心情（1-5）", "精神（1-5）", "症狀"];
const num = (x, digits = 0) => typeof x === "number" && isFinite(x) ? (digits ? x.toFixed(digits) : String(Math.round(x))) : "";
// 0 cups of water / 0 minutes of exercise is what an untouched day holds: written as blank, like the app shows it.
// RFC 4180 quoting; a leading = + - @ is prefixed with ' so a spreadsheet does not run it as a formula.
export const csvCell = (v, sep = ",") => {
  let s = v == null ? "" : String(v);
  if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
  return /["\r\n]/.test(s) || s.includes(sep) ? '"' + s.replace(/"/g, '""') + '"' : s;
};
export function dayRow(date, r) {
  const s = r.sleep || {}, h = r.health || {}, meals = (r.meals || []).filter((m) => m && m.nut);
  const tot = (k) => meals.length ? meals.reduce((a, m) => a + (typeof m.nut[k] === "number" ? m.nut[k] : 0), 0) : null;
  const sm = sleepMin(s);
  return [date, sm == null ? "" : (sm / 60).toFixed(1), num(s.quality), num(tot("kcal")), num(tot("protein")), num(r.water || null), num(h.weight, 1), num(h.exercise || null), num(h.mood), num(h.energy), (h.symptoms || []).join("、")];
}
// rows: [[date, record], …] in any order; written oldest first. A file is comma-separated with a BOM; for
// pasting into a spreadsheet use { sep: "\t", bom: false } (tabs split into columns, commas do not).
export function toCSV(rows, { sep = ",", bom = true } = {}) {
  const lines = [CSV_COLUMNS, ...rows.slice().sort((a, b) => a[0] < b[0] ? -1 : 1).map(([d, r]) => dayRow(d, r || {}))];
  return (bom ? "\uFEFF" : "") + lines.map((l) => l.map((c) => csvCell(c, sep)).join(sep)).join("\r\n") + "\r\n";
}
