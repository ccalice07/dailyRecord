import test from "node:test";
import assert from "node:assert/strict";
import { toCSV, csvCell, CSV_COLUMNS } from "../../js/lib/csv.js";

test("one row per day, oldest first, BOM and header", () => {
  const csv = toCSV([
    ["2026-12-25", { water: 6, health: { weight: 52.34, mood: 4, exercise: 30, symptoms: ["頭痛", "疲倦"] }, meals: [{ nut: { kcal: 500.4, protein: 20 } }, { nut: { kcal: 300, protein: 12.6 } }, { food: "沒估" }] }],
    ["2026-12-24", { sleep: { bed: "23:30", wake: "07:00", quality: 3 } }],
  ]);
  assert.ok(csv.startsWith("\uFEFF"));
  const lines = csv.slice(1).trim().split("\r\n");
  assert.equal(lines[0], CSV_COLUMNS.join(","));
  assert.equal(lines[1], "2026-12-24,7.5,3,,,,,,,,");
  assert.equal(lines[2], "2026-12-25,,,800,33,6,52.3,30,4,,頭痛、疲倦");
});
test("quoting and formula guard", () => {
  assert.equal(csvCell('a,b'), '"a,b"');
  assert.equal(csvCell('say "hi"'), '"say ""hi"""');
  assert.equal(csvCell("=HYPERLINK(1)"), "'=HYPERLINK(1)");
  assert.equal(csvCell("-5"), "'-5");
  assert.equal(csvCell(null), "");
});
test("tab-separated for pasting", () => {
  const t = toCSV([["2026-12-25", { water: 3, health: { symptoms: ["a,b"] } }]], { sep: "\t", bom: false });
  assert.ok(!t.startsWith("\uFEFF"));
  assert.equal(t.trim().split("\r\n")[1], "2026-12-25\t\t\t\t\t3\t\t\t\t\ta,b");
});
