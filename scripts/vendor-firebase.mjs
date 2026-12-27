// Copies the Firebase browser builds (app, auth, firestore) from node_modules into js/vendor/firebase/, pointing
// their imports at each other instead of www.gstatic.com: the app loads nothing from other sites (CSP 'self').
// Run after changing the firebase version in package.json:  npm install && npm run vendor
import fs from "node:fs";
import path from "node:path";
const src = path.resolve("node_modules/firebase"), out = path.resolve("js/vendor/firebase");
const { version } = JSON.parse(fs.readFileSync(path.join(src, "package.json"), "utf8"));
fs.mkdirSync(out, { recursive: true });
for (const f of ["firebase-app.js", "firebase-auth.js", "firebase-firestore.js"]) {
  let s = fs.readFileSync(path.join(src, f), "utf8").replaceAll("https://www.gstatic.com/firebasejs/" + version + "/", "./");
  s = s.replace(/\n\/\/# sourceMappingURL=.*$/, "\n");
  if (s.includes("www.gstatic.com/firebasejs")) throw new Error(f + ": an import still points at gstatic");
  fs.writeFileSync(path.join(out, f), "/* Firebase " + version + " (Apache-2.0), copied by scripts/vendor-firebase.mjs */\n" + s);
}
fs.writeFileSync(path.join(out, "VERSION"), version + "\n");
console.log("Firebase " + version + " → js/vendor/firebase/");
