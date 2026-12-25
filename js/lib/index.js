// 健康日誌 — ES module entry. Pure logic lives in js/lib/ as modules (unit-tested with node:test).
// The page's other scripts are classic, deferred scripts that run after this one, so the exports are
// also put on globalThis for them. New logic should go here as modules; the rest moves over step by step.
import * as merge from "./merge.js";
import * as validate from "./validate.js";
import * as date from "./date.js";
import * as cycle from "./cycle.js";
import * as stats from "./stats.js";
import * as sync from "./sync.js";
import * as daymap from "./daymap.js";
import * as migrate from "./migrate.js";
import * as healthimport from "./healthimport.js";
import * as demo from "./demo.js";
import * as i18n from "./i18n.js";

Object.assign(globalThis, merge, validate, date, cycle, stats, sync, daymap, migrate, healthimport, demo, i18n);
