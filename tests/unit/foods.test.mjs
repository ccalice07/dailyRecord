import test from "node:test";
import assert from "node:assert/strict";
import { FOODS, matchFoods, nutFromText, splitFoods } from "../../js/lib/foods.js";

test("FOODS: every row is plausible", () => {
  assert.ok(FOODS.length >= 150, "table has " + FOODS.length + " rows");
  const names = new Set();
  for (const f of FOODS) {
    assert.ok(!names.has(f.name), "duplicate " + f.name); names.add(f.name);
    const n = f.nut;
    for (const k of ["kcal", "protein", "carbs", "fat", "fiber", "sodium"]) assert.ok(Number.isFinite(n[k]) && n[k] >= 0, f.name + " " + k);
    assert.ok(n.kcal <= 1500 && n.protein <= 80 && n.sodium <= 3000, f.name + " in range");
    assert.ok(n.fiber <= n.carbs + 0.5 || n.carbs === 0, f.name + " fiber ≤ carbs");
    const macro = 4 * (n.protein + n.carbs) + 9 * n.fat;
    if (macro > 20) assert.ok(Math.abs(n.kcal - macro) / macro <= 0.25 || f.name === "啤酒" || f.name === "紅酒", f.name + " kcal matches macros");
    assert.ok(f.count >= 1 && f.serving, f.name + " serving");
  }
});
test("matchFoods: suggestions while typing", () => {
  assert.equal(matchFoods("雞腿")[0].name, "雞腿");
  assert.ok(matchFoods("雞腿便").some((f) => f.name === "雞腿便當"));
  assert.equal(matchFoods("白飯、無糖豆")[0].name, "無糖豆漿"); // the last part is what's being typed
  assert.equal(matchFoods("魯肉飯")[0].name, "滷肉飯");          // alias
  assert.deepEqual(matchFoods(""), []);
  assert.ok(matchFoods("珍奶", 5).length <= 5);
});
test("nutFromText: one food, an alias, brackets and sizes", () => {
  const a = nutFromText("雞腿便當");
  assert.ok(a && a.kcal > 600 && a.protein > 30 && a.local && a.basis.startsWith("內建參考值：雞腿便當"));
  assert.equal(nutFromText("雞腿飯").kcal, a.kcal);
  assert.equal(nutFromText("雞腿便當（飯半碗）").kcal, a.kcal);
  assert.equal(nutFromText("ｃｏｌａ") , null);
  assert.equal(nutFromText("中杯無糖豆漿").protein, 14);       // "無糖" stays part of the name
  assert.equal(nutFromText("珍奶 半糖 少冰").kcal, nutFromText("珍奶").kcal); // order words add nothing
});
test("nutFromText: several foods add up; counts scale", () => {
  const sum = nutFromText("雞腿便當、中杯無糖豆漿");
  assert.equal(sum.kcal, nutFromText("雞腿便當").kcal + nutFromText("無糖豆漿").kcal);
  assert.ok(sum.basis.includes("＋"));
  assert.equal(nutFromText("2顆茶葉蛋").protein, 14);
  assert.equal(nutFromText("水餃15顆").protein, 30);   // the serving is 10 顆
  assert.equal(nutFromText("半碗白飯").carbs, Math.round(57 / 2));
  assert.equal(nutFromText("白飯一碗").carbs, 57);
});
test("nutFromText: anything unknown → null (no half counts)", () => {
  assert.equal(nutFromText("雞腿便當、外星人燒烤"), null);
  assert.equal(nutFromText("咖哩雞"), null);
  assert.equal(nutFromText(""), null);
  assert.equal(nutFromText("半糖"), null);
});
test("splitFoods", () => {
  assert.deepEqual(splitFoods("白飯、滷蛋，燙青菜＋味噌湯 豆漿"), ["白飯", "滷蛋", "燙青菜", "味噌湯", "豆漿"]);
});
