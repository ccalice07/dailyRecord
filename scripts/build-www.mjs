// Copies the files the Android app needs into www/ (Capacitor's webDir, capacitor.config.json). Not copied:
// tests, docs, node_modules, screenshots, and sw.js (the app is installed, it needs no offline cache).
// Run: npm run build:www   (npm run android:sync also copies www/ into android/)
import fs from "node:fs";
import path from "node:path";

export const APP_FILES = ["index.html", "delete-account.html", "manifest.webmanifest", "css", "js", "icons"];
export function buildWww(root = process.cwd(), out = path.join(root, "www")) {
  fs.rmSync(out, { recursive: true, force: true });
  fs.mkdirSync(out, { recursive: true });
  for (const f of APP_FILES) fs.cpSync(path.join(root, f), path.join(out, f), { recursive: true });
  return out;
}
if (import.meta.url === "file://" + process.argv[1]) console.log("→ " + path.relative(process.cwd(), buildWww()));
