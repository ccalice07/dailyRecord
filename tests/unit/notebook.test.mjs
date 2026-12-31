import test from "node:test";
import assert from "node:assert/strict";
import { isPhotoId, newPhotoId, notebookItems, dayKcal, ringPct, weekOf, foodEmoji } from "../../js/lib/notebook.js";
import { cleanDay } from "../../js/lib/validate.js";

test("photo ids", () => {
  const id = newPhotoId(1767100000000, () => 0.5);
  assert.ok(isPhotoId(id), id);
  assert.ok(!isPhotoId("x123456") && !isPhotoId("p1") && !isPhotoId("p../../etc") && !isPhotoId(7));
  assert.notEqual(newPhotoId(), newPhotoId());
});
test("notebookItems: by time, untimed last, kcal and photo", () => {
  const it = notebookItems([{ type: "晚餐", time: "19:00", food: "餛飩湯", nut: { kcal: 415.4 } }, { type: "點心", time: "", food: "牛奶" },
    { type: "早餐", time: "08:10", food: "草莓", nut: { kcal: 48 }, photo: "pabc1234" }, { type: "午餐", time: "12:00", food: "便當", photo: "bad" }]);
  assert.deepEqual(it.map((x) => [x.name, x.kcal, x.photo, x.emoji]), [["草莓", 48, "pabc1234", "🍓"], ["便當", null, null, "🍱"], ["餛飩湯", 415, null, "🥟"], ["牛奶", null, null, "🥛"]]);
  assert.equal(dayKcal([{ nut: { kcal: 48 } }, { nut: { kcal: 415.4 } }, {}]), 463);
});
test("ringPct", () => {
  assert.equal(ringPct(0, 0, false), 0); assert.equal(ringPct(0, 0, true), 1);
  assert.equal(ringPct(900, 1800, true), 0.5); assert.equal(ringPct(3000, 1800, true), 1);
});
test("weekOf: Monday to Sunday", () => {
  assert.deepEqual(weekOf("2026-12-30"), ["2026-12-28", "2026-12-29", "2026-12-30", "2026-12-31", "2027-01-01", "2027-01-02", "2027-01-03"]);
  assert.equal(weekOf("2027-01-03")[0], "2026-12-28", "Sunday belongs to the week before");
  assert.equal(foodEmoji("隨便"), "🍽️");
});
test("validate keeps a good photo id and drops a bad one", () => {
  const r = cleanDay({ date: "2026-12-30", meals: [{ type: "早餐", time: "", food: "a", feel: "", photo: "pabc1234" }, { type: "早餐", time: "", food: "b", feel: "", photo: "<img>" }] });
  assert.equal(r.rec.meals[0].photo, "pabc1234");
  assert.equal(r.rec.meals[1].photo, undefined);
});

import { defaultSpot, stickerName, simplify, inkStr, inkPath, inkBytes, clampSpot } from "../../js/lib/notebook.js";
test("free layout helpers", () => {
  assert.deepEqual(defaultSpot(0), { x: 50, y: 40 }); assert.deepEqual(defaultSpot(1), { x: 530, y: 190 }); assert.deepEqual(defaultSpot(2), { x: 50, y: 680 });
  assert.equal(stickerName("小米鍋巴麻辣味（1小包，約25g）、白色飲品"), "小米鍋巴麻辣味");
  assert.equal(stickerName("一顆百香果、一顆柳丁"), "一顆百香果");
  assert.equal(stickerName("超級無敵好吃的巨無霸雞腿便當加滷蛋"), "超級無敵好吃的巨無霸雞…");
  assert.deepEqual(clampSpot(990, -5, 420), { x: 580, y: 0 });
  const pts = simplify([[0, 0], [2, 2], [10, 0], [10.4, 0.2], [30, 40]]);
  assert.deepEqual(pts, [[0, 0], [10, 0], [30, 40]]);
  assert.equal(simplify(Array.from({ length: 999 }, (_, i) => [i * 7 % 1000, i * 7])).length, 300);
  assert.equal(inkPath(inkStr(pts)), "M0,0 L10,0 30,40");
  assert.equal(inkPath("5,5"), "M5,5 l0.1,0");
  assert.equal(inkPath("1,2 <script>"), "");
  assert.equal(inkBytes([{ p: "1,1 2,2" }]), 37);
});
test("validate: nb notes, stickers and ink", () => {
  const r = cleanDay({ date: "2026-12-30", meals: [{ type: "早餐", time: "", food: "a", feel: "", nx: 100, ny: 300 }],
    nb: { notes: [{ id: "n1abc", x: 10, y: 20, t: "今天好開心", c: "y" }, { id: "n2abc", x: 10, y: 20, t: "x", c: "red" }, { id: "../bad", x: 1, y: 1, t: "a", c: "y" }],
      deco: [{ id: "d1abc", x: 5, y: 5, e: "⭐" }, { id: "d2abc", x: 5, y: 5, e: "<b>" }],
      ink: [{ id: "k1abc", c: "#3d3a34", w: 6, p: "1,2 3,4" }, { id: "k2abc", c: "#3d3a34", w: 6, p: "javascript:1" }], extra: 1 } });
  assert.equal(r.rec.meals[0].nx, 100);
  assert.deepEqual(r.rec.nb.notes.map((n) => [n.id, n.c]), [["n1abc", "y"], ["n2abc", undefined]], "bad colour dropped, note kept; bad id dropped");
  assert.deepEqual(r.rec.nb.deco.map((n) => n.id), ["d1abc"]);
  assert.deepEqual(r.rec.nb.ink.map((n) => n.id), ["k1abc"]);
  assert.ok(r.dropped.includes("day.nb.extra"));
  assert.ok(cleanDay({ date: "2026-12-30", nb: { notes: [{ id: "n1abc", x: 1, y: 1, t: "只有便條", c: "w" }] } }), "a day with only a note is kept");
});

test("several photos per meal", async () => {
  const { mealPhotos, photoPos, notebookItems, MEAL_PHOTOS_MAX } = await import("../../js/lib/notebook.js");
  const { cleanDay } = await import("../../js/lib/validate.js");
  const a = "pabc1234", b = "pdef5678", c = "pghi9012";
  assert.deepEqual(mealPhotos({ photo: a }), [a], "older record: just photo");
  assert.deepEqual(mealPhotos({ photo: a, photos: [b, c, b, "bad"] }), [b, c], "photos wins, no repeats, bad ids out");
  assert.deepEqual(mealPhotos({}), []);
  assert.equal(MEAL_PHOTOS_MAX, 6);
  const m = { food: "泰式酸辣蝦湯（蝦仁約80g）", time: "18:00", photos: [a, b, c], photo: a, nx: 10, ny: 20, np: [null, { x: 300, y: 400 }] };
  assert.deepEqual(photoPos(m, 0), { x: 10, y: 20 }); assert.equal(photoPos(m, 1), null); assert.deepEqual(photoPos(m, 2), { x: 300, y: 400 });
  const it = notebookItems([{ food: "飯", time: "08:00" }, m]);
  assert.equal(it.length, 4, "one sticker per photo, one for the meal without");
  assert.deepEqual(it.map((x) => [x.idx, x.pi, x.photo, x.count]), [[0, 0, null, 1], [1, 0, a, 3], [1, 1, b, 3], [1, 2, c, 3]]);
  assert.deepEqual(it[3].pos, { x: 300, y: 400 });
  const r = cleanDay({ date: "2026-12-30", meals: [{ food: "湯", photos: [a, a, b, "nope", c, "pjkl3456", "pmno7890", "ppqr1234", "pstu5678"], photo: "pzzz0000", np: [{ x: 1, y: 2 }, null, { x: 5000, y: 1 }, { x: 1, y: 2, z: 3 }, null, null, null, null] }] });
  const mm = r.rec.meals[0];
  assert.equal(mm.photos.length, 6, "at most 6"); assert.equal(mm.photo, a, "photo follows the first");
  assert.ok(!mm.photos.includes("nope"));
  assert.deepEqual(mm.np, [{ x: 1, y: 2 }, null, null, null, null], "bad spots out, one fewer than photos");
});
