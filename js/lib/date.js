// Dates are local calendar days written "YYYY-MM-DD"; times are "HH:MM".
export const pad = (n) => String(n).padStart(2, "0");
export const ymd = (d) => d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
export const parse = (s) => { const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d); };
export const shift = (s, n) => { const d = parse(s); d.setDate(d.getDate() + n); return ymd(d); };
// The Monday of the week that holds day s (weeks run Monday–Sunday everywhere in the app).
export const mondayOf = (s) => shift(s, -((parse(s).getDay() + 6) % 7));
export const diffDays = (a, b) => Math.round((parse(b) - parse(a)) / 86400000);
// Average of a list of numbers; null for an empty list.
export const mean = (a) => a.length ? a.reduce((x, y) => x + y, 0) / a.length : null;
// Minutes slept from bed to wake; a wake time at or before bed time means the night crossed midnight.
export const sleepMin = (s) => {
  if (!s || !s.bed || !s.wake) return null;
  const [bh, bm] = s.bed.split(":").map(Number), [wh, wm] = s.wake.split(":").map(Number);
  let m = (wh * 60 + wm) - (bh * 60 + bm); if (m <= 0) m += 1440; return m;
};
