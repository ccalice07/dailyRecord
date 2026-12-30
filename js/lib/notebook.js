// 美食手帳 (js/photos.js): pure helpers for the sticker notebook.
import { parse, ymd, shift } from "./date.js";

// A photo id kept on a meal ({ photo }): the picture itself lives only in this phone's IndexedDB.
export const isPhotoId = (v) => typeof v === "string" && /^p[0-9a-z]{6,30}$/.test(v);
export const newPhotoId = (now = Date.now(), rnd = Math.random) => "p" + now.toString(36) + Math.floor(rnd() * 36 ** 6).toString(36).padStart(6, "0");

// The day's meals as stickers, by time (meals without a time last, in the order they were added).
export function notebookItems(meals) {
  return (meals || []).map((m, i) => ({ m, i })).sort((a, b) => (a.m.time || "99").localeCompare(b.m.time || "99") || a.i - b.i).map(({ m }) => ({
    name: String(m.food || "").trim(), type: m.type || "", time: m.time || "",
    kcal: m.nut && typeof m.nut.kcal === "number" ? Math.round(m.nut.kcal) : null,
    photo: isPhotoId(m.photo) ? m.photo : null, emoji: foodEmoji(m.food),
  }));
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
