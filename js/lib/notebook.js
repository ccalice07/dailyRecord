// 美食手帳 (js/photos.js): pure helpers for the sticker notebook.
import { parse, ymd, shift } from "./date.js";

// A photo id kept on a meal ({ photo }): the picture itself lives only in this phone's IndexedDB.
export const isPhotoId = (v) => typeof v === "string" && /^p[0-9a-z]{6,30}$/.test(v);
export const newPhotoId = (now = Date.now(), rnd = Math.random) => "p" + now.toString(36) + Math.floor(rnd() * 36 ** 6).toString(36).padStart(6, "0");

// A meal's photos: { photos: [id…] } (new), or just { photo } (older records). At most MEAL_PHOTOS_MAX.
export const MEAL_PHOTOS_MAX = 6;
export function mealPhotos(m) {
  if (!m) return [];
  const l = Array.isArray(m.photos) && m.photos.length ? m.photos : (m.photo ? [m.photo] : []);
  return [...new Set(l.filter(isPhotoId))].slice(0, MEAL_PHOTOS_MAX);
}
// Where photo pi of a meal sits on the paper: the first in nx/ny, the others in np[pi-1].
export function photoPos(m, pi) {
  const p = pi === 0 ? { x: m.nx, y: m.ny } : ((m.np || [])[pi - 1] || {});
  return typeof p.x === "number" && typeof p.y === "number" ? { x: p.x, y: p.y } : null;
}
// The day's meals as stickers, one per photo (a meal without a photo is one emoji sticker), by time (meals without a time last, in the order they were added).
export function notebookItems(meals) {
  return (meals || []).map((m, i) => ({ m, i })).sort((a, b) => (a.m.time || "99").localeCompare(b.m.time || "99") || a.i - b.i).flatMap(({ m, i }) => {
    const ps = mealPhotos(m), base = {
      name: String(m.food || "").trim(), type: m.type || "", time: m.time || "",
      kcal: m.nut && typeof m.nut.kcal === "number" ? Math.round(m.nut.kcal) : null,
      emoji: foodEmoji(m.food), idx: i, short: stickerName(m.food), photos: ps, count: Math.max(1, ps.length),
    };
    return (ps.length ? ps : [null]).map((photo, pi) => ({ ...base, photo, pi, pos: photoPos(m, pi) }));
  });
}
export const dayKcal = (meals) => Math.round((meals || []).reduce((s, m) => s + (m.nut && typeof m.nut.kcal === "number" ? m.nut.kcal : 0), 0));
// How full a day's ring is: share of the calorie goal, or simply full when there is a record and no goal is set.
export function ringPct(kcal, goal, hasRecord) {
  if (!goal) return hasRecord ? 1 : 0;
  return Math.max(0, Math.min(1, (kcal || 0) / goal));
}
// Monday … Sunday of the week holding day.
export function weekOf(day) {
  const d = parse(day), mon = shift(ymd(d), -((d.getDay() + 6) % 7));
  return Array.from({ length: 7 }, (_, i) => shift(mon, i));
}
// A picture for a meal without a photo, from words in its name.
const EMOJI = [[/草莓|莓/, "🍓"], [/蘋果/, "🍎"], [/香蕉/, "🍌"], [/芭樂|水果|奇異果|橘|柳丁|葡萄/, "🍇"], [/西瓜/, "🍉"], [/沙拉|蔬菜|青菜|燙/, "🥗"],
  [/麵|拉麵|烏龍|義大利/, "🍜"], [/餛飩|水餃|餃|湯圓/, "🥟"], [/湯/, "🍲"], [/便當|飯|丼|咖哩/, "🍱"], [/壽司/, "🍣"], [/麵包|吐司|三明治|貝果/, "🥪"],
  [/漢堡/, "🍔"], [/披薩/, "🍕"], [/雞|炸雞/, "🍗"], [/牛排|牛肉|豬|肉/, "🥩"], [/魚|蝦|海鮮/, "🍤"], [/蛋/, "🍳"],
  [/豆漿|牛奶|牛乳|優格|優酪/, "🥛"], [/咖啡|拿鐵/, "☕"], [/茶|奶茶/, "🧋"], [/果汁|飲料|汽水/, "🧃"], [/蛋糕|甜點|餅乾|巧克力|冰淇淋/, "🍰"], [/燕麥|粥|麥片/, "🥣"]];
export function foodEmoji(food) {
  const s = String(food || "");
  for (const [re, e] of EMOJI) if (re.test(s)) return e;
  return "🍽️";
}

// ---------- free layout (units: the paper is 1000 wide; y grows downwards) ----------
export const NB_W = 1000, NB_STICKER = 420, NB_INK_MAX = 24 * 1024, NB_INK_POINTS = 300, NB_NOTE_MAX = 300;
export const DECOS = ["😊", "🥰", "😋", "😴", "😤", "🥲", "⭐", "❤️", "🌸", "☁️", "🌈", "🔥", "💪", "🍀", "✨", "🎀"];
export const NOTE_COLORS = ["y", "p", "b", "w"];
export const INK_COLORS = ["#3d3a34", "#d0577a", "#3f7fd0", "#e09a2b"];
// Where the i-th sticker sits until it is moved: two columns, the right one a little lower.
export function defaultSpot(i) {
  const right = i % 2 === 1;
  return { x: right ? 530 : 50, y: 40 + Math.floor(i / 2) * 640 + (right ? 150 : 0) };
}
// The short name on a sticker: up to the first bracket or list separator, 12 characters at most.
export function stickerName(food) {
  const s = String(food || "").trim(), cut = s.split(/[（(、,，;；/]/)[0].trim() || s;
  return cut.length > 12 ? cut.slice(0, 11) + "…" : cut;
}
const clampN = (v, lo, hi) => Math.max(lo, Math.min(hi, Math.round(v)));
export const clampSpot = (x, y, w = 0) => ({ x: clampN(x, 0, NB_W - w), y: clampN(y, 0, 20000) });
// Pen strokes: points closer than 6 units to the last kept one are dropped, at most NB_INK_POINTS kept.
export function simplify(pts, min = 6) {
  const out = [];
  for (const [x, y] of pts) {
    const p = [clampN(x, 0, NB_W), clampN(y, 0, 20000)], l = out[out.length - 1];
    if (!l || Math.hypot(p[0] - l[0], p[1] - l[1]) >= min) out.push(p);
    if (out.length >= NB_INK_POINTS) break;
  }
  return out;
}
export const inkStr = (pts) => pts.map((p) => p[0] + "," + p[1]).join(" ");
export const isInkStr = (s) => typeof s === "string" && s.length <= 4000 && /^\d{1,5},\d{1,5}( \d{1,5},\d{1,5})*$/.test(s);
export function inkPath(s) {
  if (!isInkStr(s)) return "";
  const pts = s.split(" ");
  return "M" + pts[0] + (pts.length === 1 ? " l0.1,0" : " L" + pts.slice(1).join(" "));
}
export const inkBytes = (ink) => (ink || []).reduce((n, s) => n + (s.p ? s.p.length : 0) + 30, 0);
export const isNbId = (v) => typeof v === "string" && /^[a-z0-9]{4,24}$/.test(v);
