// Validation for one day's record coming from outside (a pasted backup).
// cleanDay(rec) returns { rec, dropped } with every field type-checked and size-limited, or null when the
// record is unusable. Wrong-typed fields are dropped one by one, so a single bad field doesn't lose the day.
import { DECOS, NOTE_COLORS, INK_COLORS, isInkStr, isNbId, isPhotoId, MEAL_PHOTOS_MAX } from "./notebook.js";
const MAX_STR = 2000, MAX_ARR = 100, MAX_BYTES = 64 * 1024;
const str = (v) => typeof v === "string" && v.length <= MAX_STR;
const num = (lo, hi) => (v) => typeof v === "number" && Number.isFinite(v) && v >= lo && v <= hi;
const hhmm = (v) => typeof v === "string" && /^\d{2}:\d{2}$/.test(v);
const prim = (v) => str(v) || (typeof v === "number" && Number.isFinite(v)) || typeof v === "boolean";
const obj = (shape, rest) => ({ obj: shape, rest });
const arr = (item) => ({ arr: item });

const nbId = isNbId;
// Where a meal's 2nd, 3rd… photo sits in 美食手帳, or null for "not moved yet".
const npSpot = (v) => v === null || (!!v && typeof v === "object" && !Array.isArray(v) && Object.keys(v).length === 2 && num(0, 1000)(v.x) && num(0, 20000)(v.y));
const SPEC = obj({
  date: str, updatedAt: str,
  sleep: obj({ bed: hhmm, wake: hhmm, quality: num(1, 5), wakeups: num(0, 50), nap: num(0, 1440), note: str,
    naps: arr(obj({ start: hhmm, end: hhmm, min: num(0, 1440) }, prim)) }, prim),
  meals: arr(obj({ type: str, time: (v) => v === "" || hhmm(v), food: str, feel: str, nut: obj({}, prim), photo: (v) => typeof v === "string" && /^p[0-9a-z]{6,30}$/.test(v),
    photos: arr(isPhotoId), np: arr(npSpot), nx: num(0, 1000), ny: num(0, 20000) }, prim)),
  // 美食手帳 (js/photos.js, js/lib/notebook.js): notes, small stickers and pen strokes on the day's page
  nb: obj({
    notes: arr(obj({ id: nbId, x: num(0, 1000), y: num(0, 20000), t: (v) => typeof v === "string" && v.length <= 300, c: (v) => NOTE_COLORS.includes(v) }, null)),
    deco: arr(obj({ id: nbId, x: num(0, 1000), y: num(0, 20000), e: (v) => DECOS.includes(v) }, null)),
    ink: arr(obj({ id: nbId, c: (v) => INK_COLORS.includes(v), w: num(2, 20), p: isInkStr }, null)),
  }, null),
  water: num(0, 50), waterTimes: arr(hhmm),
  period: obj({ flow: num(0, 4), pain: num(0, 4) }, prim),
  health: obj({ mood: num(1, 5), energy: num(1, 5), weight: num(20, 300), exercise: num(0, 1440),
    note: str, moodNote: str, workout: str, symptoms: arr(str), sets: obj({}, str),
    extra: arr(obj({ name: str, detail: str }, prim)) }, prim),
}, null);

function clean(v, spec, path, dropped) {
  if (typeof spec === "function") { if (spec(v)) return v; dropped.push(path); return undefined; }
  if (spec.arr) {
    if (!Array.isArray(v)) { dropped.push(path); return undefined; }
    const out = [];
    v.slice(0, MAX_ARR).forEach((x, i) => { const c = clean(x, spec.arr, path + "[" + i + "]", dropped); if (c !== undefined) out.push(c); });
    if (v.length > MAX_ARR) dropped.push(path + " (only the first " + MAX_ARR + " kept)");
    return out;
  }
  if (v === null || typeof v !== "object" || Array.isArray(v)) { dropped.push(path); return undefined; }
  const out = {};
  for (const [k, x] of Object.entries(v)) {
    if (k === "__proto__" || k === "constructor" || k === "prototype") { dropped.push(path + "." + k); continue; }
    const s = spec.obj[k] || spec.rest;
    if (!s) { dropped.push(path + "." + k); continue; }
    const c = clean(x, s, path + "." + k, dropped);
    if (c !== undefined) out[k] = c;
  }
  return out;
}

export function cleanDay(rec) {
  if (rec === null || typeof rec !== "object" || Array.isArray(rec)) return null;
  let size = 0; try { size = JSON.stringify(rec).length; } catch (e) { return null; }
  if (size > MAX_BYTES) return null;
  const dropped = [], out = clean(rec, SPEC, "day", dropped);
  // Items that lost their required field are not worth keeping (a meal without food, an exercise without a name).
  if (out && Array.isArray(out.meals)) out.meals = out.meals.filter((m) => m.food);
  if (out && Array.isArray(out.meals)) out.meals.forEach((m) => {
    if (!m.photos) return;
    m.photos = [...new Set(m.photos)].slice(0, MEAL_PHOTOS_MAX);
    if (!m.photos.length) delete m.photos; else m.photo = m.photos[0];
    if (m.np) m.np = m.np.slice(0, Math.max(0, (m.photos || []).length - 1));
  });
  if (out && out.nb) {
    const nb = out.nb;
    if (nb.notes) nb.notes = nb.notes.filter((n) => n.id && n.x != null && n.y != null && typeof n.t === "string");
    if (nb.deco) nb.deco = nb.deco.filter((d) => d.id && d.x != null && d.y != null && d.e);
    if (nb.ink) nb.ink = nb.ink.filter((k) => k.id && k.c && k.w && k.p);
  }
  if (out && out.health && Array.isArray(out.health.extra)) out.health.extra = out.health.extra.filter((e) => e.name);
  return out && Object.keys(out).some((k) => k !== "date" && k !== "updatedAt") ? { rec: out, dropped } : null;
}

// Profile picture: a small data URL the app made itself (192×192 JPEG, ~10–20 KB). Anything else — another
// scheme, another type, or too big — is refused, so a pasted backup can't put a script URL or a huge blob there.
export const AVATAR_MAX = 100 * 1024;
export function isAvatar(s) {
  return typeof s === "string" && s.length <= AVATAR_MAX && /^data:image\/(jpeg|png);base64,[A-Za-z0-9+/]+=*$/.test(s);
}
