// ESLint for a no-build app. js/*.js are classic scripts that share one global scope (loaded in order by
// index.html); js/lib/*.js are ES modules whose exports js/lib/index.js puts on globalThis. Instead of a
// hand-kept list, the shared globals are read from the files themselves: every top-level declaration of a
// classic script, and every export of a module. `no-undef` then catches a name nobody declares.
import fs from "node:fs";
import * as espree from "espree";
import globals from "globals";
import nounsanitized from "eslint-plugin-no-unsanitized";

const parse = (f, sourceType) => espree.parse(fs.readFileSync(f, "utf8"), { ecmaVersion: "latest", sourceType });
const names = (decl) => decl.type === "FunctionDeclaration" || decl.type === "ClassDeclaration" ? [decl.id.name]
  : decl.type === "VariableDeclaration" ? decl.declarations.flatMap((d) => d.id.type === "Identifier" ? [d.id.name] : []) : [];
const shared = {}, where = {};
for (const f of fs.readdirSync("js").filter((f) => f.endsWith(".js"))) {
  for (const n of parse("js/" + f, "script").body.flatMap(names)) {
    // Two classic scripts declaring the same top-level name: with let/const the page fails to start.
    if (where[n]) throw new Error(`"${n}" is declared at top level in both js/${where[n]} and js/${f}`);
    where[n] = f; shared[n] = "writable";
  }
}
for (const f of fs.readdirSync("js/lib").filter((f) => f.endsWith(".js") && f !== "index.js")) {
  for (const node of parse("js/lib/" + f, "module").body) if (node.type === "ExportNamedDeclaration" && node.declaration) for (const n of names(node.declaration)) shared[n] = "readonly";
}
Object.assign(shared, { i18nReady: "readonly", EN: "readonly", PATTERNS: "readonly", LANGS: "readonly" }); // set by js/lib/index.js

const rules = {
  "no-undef": "error",
  "no-unused-vars": ["error", { vars: "local", args: "none", caughtErrors: "none", ignoreRestSiblings: true }],
  "no-use-before-define": ["error", { functions: false, classes: true, variables: false }],
  "no-redeclare": ["error", { builtinGlobals: false }],
  "no-dupe-keys": "error",
  "no-unreachable": "error",
  "eqeqeq": ["error", "smart"],
  // innerHTML / insertAdjacentHTML / document.write with anything but a constant string
  "no-unsanitized/property": "error",
  "no-unsanitized/method": "error",
};
export default [
  { ignores: ["node_modules/**", "tests/.page*.html", "coverage/**", "js/vendor/**"] },
  { files: ["js/*.js"], plugins: { "no-unsanitized": nounsanitized }, languageOptions: { sourceType: "script", globals: { ...globals.browser, ...shared } }, rules },
  { files: ["js/firebase/*.js", "js/standalone/*.js"], plugins: { "no-unsanitized": nounsanitized }, languageOptions: { sourceType: "module", globals: globals.browser }, rules },
  { files: ["js/lib/*.js"], plugins: { "no-unsanitized": nounsanitized }, languageOptions: { sourceType: "module", globals: { ...globals.browser, reportError: "readonly" } }, rules },
  { files: ["sw.js"], languageOptions: { sourceType: "script", globals: globals.serviceworker }, rules: { "no-undef": "error" } },
  { files: ["tests/**/*.js", "uxcheck/**/*.mjs", "tests/**/*.mjs", "eslint.config.mjs"], languageOptions: { globals: { ...globals.node, ...globals.browser } }, rules: { "no-undef": "error" } },
];
