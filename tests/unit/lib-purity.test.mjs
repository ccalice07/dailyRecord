// js/lib/ is the pure-logic layer: ES modules with no DOM, storage or network access, so they run (and are
// tested) in Node as well as in the page. The UI scripts in js/*.js call into them.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const dir = path.resolve(import.meta.dirname, "../../js/lib");
test("lib modules don't touch the DOM, storage or network", () => {
  for (const f of fs.readdirSync(dir).filter((f) => f.endsWith(".js") && f !== "index.js")) {
    const src = fs.readFileSync(path.join(dir, f), "utf8").replace(/\/\/.*$/gm, "");
    for (const bad of ["document.", "window.", "localStorage", "sessionStorage", "fetch(", "globalThis"]) assert.ok(!src.includes(bad), f + " uses " + bad);
  }
});
test("every lib module is exported to the page", () => {
  const idx = fs.readFileSync(path.join(dir, "index.js"), "utf8");
  for (const f of fs.readdirSync(dir).filter((f) => f.endsWith(".js") && f !== "index.js")) assert.ok(idx.includes('"./' + f + '"'), f + " missing from index.js");
});
