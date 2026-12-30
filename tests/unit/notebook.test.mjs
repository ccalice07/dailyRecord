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
