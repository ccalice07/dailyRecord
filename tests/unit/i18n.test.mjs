import test from "node:test";
import assert from "node:assert/strict";
import { translateText, EN } from "../../js/lib/i18n.js";

test("exact strings, whitespace kept, unknown left alone", () => {
  assert.equal(translateText("睡眠", "en"), "Sleep");
  assert.equal(translateText("  午餐 ", "en"), "  Lunch ");
  assert.equal(translateText("我的雞腿便當", "en"), null);
  assert.equal(translateText("睡眠", "zh"), null);
});
test("patterns", () => {
  assert.equal(translateText("還差 3 杯", "en"), "3 cups to go");
  assert.equal(translateText("已匯入 2 晚睡眠、1 段小睡 ✓", "en"), "Imported 2 nights, 1 naps ✓");
  assert.equal(translateText("已匯入 2 晚睡眠 ✓", "en"), "Imported 2 nights ✓");
  assert.equal(translateText("7 小時 30 分", "en"), "7 h 30 min");
  assert.match(translateText("體重 4 天內增加 1.5 kg（2.5%），比一般波動大，留意飲食、水分和身體狀況", "en"), /^Weight up 1\.5 kg \(2\.5%\) in 4 days/);
});
test("no empty translations", () => { for (const [k, v] of Object.entries(EN)) assert.ok(v && v.trim(), k); });
test("home tile strings", () => {
  assert.equal(translateText("7.5／7.5 小時 ✓", "en"), "7.5 / 7.5 h ✓");
  assert.equal(translateText("約 1550 大卡・蛋白質 90 g", "en"), "≈ 1550 kcal · protein 90 g");
  assert.equal(translateText("精神有精神・57.5 kg・肌力 A", "en"), "Energy: Energetic · 57.5 kg · Strength A");
  assert.equal(translateText("經期：週期第 9 天・濾泡期", "en"), "Cycle day 9 · Follicular");
  assert.equal(translateText("今天還沒記：睡眠、飲食", "en"), "Not logged today: Sleep, Meals");
});
