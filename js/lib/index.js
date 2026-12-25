// 健康日誌 — ES module entry. Pure logic lives in js/lib/ as modules (unit-tested with node:test).
// The page's other scripts are classic, deferred scripts that run after this one, so the exports are
// also put on globalThis for them. New logic should go here as modules; the rest moves over step by step.
import * as merge from "./merge.js";
import * as validate from "./validate.js";

Object.assign(globalThis, merge, validate);
