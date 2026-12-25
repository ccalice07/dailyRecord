// 示範模式: made-up data for portfolio visitors, and an in-memory collection with the same API the app
// uses from window.claude's db (doc().get/set/delete, orderBy().limit().get/onSnapshot). Nothing is persisted.
import { ymd, shift } from "./date.js";

// Deterministic pseudo-random numbers (mulberry32), so every visitor sees the same demo.
function rng(seed) { return () => { seed |= 0; seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const hm = (m) => { m = ((m % 1440) + 1440) % 1440; return String(Math.floor(m / 60)).padStart(2, "0") + ":" + String(m % 60).padStart(2, "0"); };
const MEALS = [
  ["早餐", "08:10", "鮪魚蛋餅、無糖豆漿", { kcal: 420, protein: 22, carbs: 45, fat: 16 }],
  ["早餐", "08:30", "地瓜、水煮蛋兩顆、拿鐵", { kcal: 380, protein: 20, carbs: 42, fat: 13 }],
  ["午餐", "12:20", "雞腿便當（飯半碗）", { kcal: 650, protein: 38, carbs: 62, fat: 26 }],
  ["午餐", "12:40", "牛肉麵", { kcal: 720, protein: 35, carbs: 85, fat: 24 }],
  ["晚餐", "18:40", "鮭魚、燙青菜、糙米飯", { kcal: 560, protein: 34, carbs: 50, fat: 22 }],
  ["晚餐", "19:00", "滷味（豆干、海帶、青菜、雞肉）", { kcal: 480, protein: 30, carbs: 40, fat: 18 }],
];
const PLAN = ["rest", "A", "stretch", "B", "rest", "A", "cardio"];

export function demoDays(today, female) {
  const r = rng(20261225), out = {};
  for (let i = 59; i >= 0; i--) {
    const k = shift(today, -i), wd = new Date(+k.slice(0, 4), +k.slice(5, 7) - 1, +k.slice(8)).getDay();
    const bed = 23 * 60 + 20 + Math.round((r() - 0.4) * 110), len = 330 + Math.round(r() * 170);
    const rec = { date: k, updatedAt: k + "T22:00:00.000Z",
      sleep: { bed: hm(bed), wake: hm(bed + len), quality: Math.min(5, Math.max(1, Math.round(len / 100 - 0.5 + r()))), wakeups: Math.floor(r() * 3) },
      water: 4 + Math.floor(r() * 6), meals: [],
      health: { mood: Math.min(5, Math.max(1, Math.round(2 + len / 200 + r()))), energy: Math.min(5, Math.max(1, Math.round(1.5 + len / 200 + r()))), symptoms: r() < 0.15 ? ["疲倦"] : [] } };
    [0, 2, 4].forEach((j) => { const m = MEALS[j + (r() < 0.5 ? 0 : 1)]; rec.meals.push({ type: m[0], time: m[1], food: m[2], nut: { ...m[3] } }); });
    if (i % 3 === 0) rec.health.weight = Math.round((58.6 - (59 - i) * 0.02 + (r() - 0.5) * 0.4) * 10) / 10;
    const w = PLAN[wd]; if (w !== "rest") rec.health.workout = w;
    if (w === "A" || w === "B") rec.health.sets = w === "A" ? { "啞鈴划船": (3 + Math.floor((59 - i) / 20)) + "kg×12" } : { "高腳杯深蹲": (6 + Math.floor((59 - i) / 15)) + "kg×10" };
    if (r() < 0.3) rec.sleep.naps = [{ start: "18:30", end: "19:00", min: 30 }], rec.sleep.nap = 30;
    out[k] = rec;
  }
  if (female) {
    // periods 29 and 30 days apart, last one 8 days ago
    [shift(today, -67), shift(today, -38), shift(today, -8)].forEach((s) => {
      for (let d = 0; d < 5; d++) { const k = shift(s, d); if (out[k]) out[k].period = { flow: d === 0 || d > 2 ? 2 : 3, pain: d < 2 ? 2 : 0 }; }
    });
  }
  return out;
}

export function demoMeta(female) {
  return {
    _profile: { sex: female ? "f" : "m", sleepGoal: 7.5, waterGoal: 8, proteinGoal: 90, weightGoal: 56 },
    _inbody: { entries: [
      { date: "2026-09-20", weight: 59.4, muscle: 22.1, fat: 17.8, fatPct: 30.0, visceral: 5 },
      { date: "2026-11-01", weight: 58.6, muscle: 22.5, fat: 16.7, fatPct: 28.5, visceral: 4 },
    ] },
    _schema: { v: 1 },
  };
}

const copy = (v) => v == null ? v : JSON.parse(JSON.stringify(v));
export function memoryCollection(initial) {
  const store = new Map(Object.entries(initial)), subs = new Set();
  const snap = () => ({ metadata: { fromCache: false }, docs: [...store.keys()].sort().reverse().map((id) => ({ id, exists: true, data: () => copy(store.get(id)) })) });
  const notify = () => setTimeout(() => subs.forEach((cb) => cb(snap())), 0);
  const q = { orderBy: () => q, limit: () => q, get: async () => snap(), onSnapshot: (cb) => { subs.add(cb); setTimeout(() => cb(snap()), 0); return () => subs.delete(cb); } };
  return {
    ...q,
    doc: (id) => ({
      get: async () => ({ exists: store.has(id), data: () => copy(store.get(id)) }),
      set: async (v) => { store.set(id, copy(v)); notify(); },
      delete: async () => { store.delete(id); notify(); },
    }),
  };
}
export const isDemo = (hash) => hash === "#demo" || hash === "#demo-m";
export const todayKey = () => ymd(new Date());
