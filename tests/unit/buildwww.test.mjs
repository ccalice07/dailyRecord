// scripts/build-www.mjs: the Android app's files, and nothing that doesn't belong in it.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { buildWww } from "../../scripts/build-www.mjs";

test("www has the app and the Firebase copy, not tests, node_modules or the service worker", () => {
  const out = buildWww(process.cwd(), fs.mkdtempSync(path.join(os.tmpdir(), "www-")));
  for (const f of ["index.html", "delete-account.html", "css/app.css", "js/boot.js", "js/lib/index.js", "js/signin.js",
    "js/firebase/account.js", "js/vendor/firebase/firebase-auth.js", "js/standalone/delete-account.js", "icons/icon-192.png"])
    assert.ok(fs.existsSync(path.join(out, f)), f);
  for (const f of ["tests", "node_modules", "docs", "sw.js", "android", "README.md"]) assert.ok(!fs.existsSync(path.join(out, f)), f);
  // every script index.html loads is there
  for (const [, src] of fs.readFileSync(path.join(out, "index.html"), "utf8").matchAll(/<script[^>]* src="([^"]+)"/g)) assert.ok(fs.existsSync(path.join(out, src)), src);
  fs.rmSync(out, { recursive: true, force: true });
});
