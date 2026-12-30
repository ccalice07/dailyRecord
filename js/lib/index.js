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
import * as vault from "./vault.js";
import * as csv from "./csv.js";
import * as collection from "./collection.js";
import * as trial from "./trial.js";
import * as account from "./account.js";
import * as foods from "./foods.js";
import * as workouts from "./workouts.js";
import * as notebook from "./notebook.js";

Object.assign(globalThis, merge, validate, date, cycle, stats, sync, daymap, migrate, healthimport, demo, vault, csv, collection, trial, account, foods, workouts, notebook);

// The English dictionary (js/lib/i18n.js, ~25 KB) is fetched only when English is chosen. Until it arrives, and
// always in Chinese, the stand-ins below answer "no translation". Deferred classic scripts do not wait for a
// module's await, so startI18n() (js/pages.js) waits on globalThis.i18nReady instead.
let lang = "zh";
try { lang = localStorage.getItem("dailyRecord.lang") === "en" ? "en" : "zh"; } catch (e) { /* no storage: Chinese */ }
Object.assign(globalThis, { translateText: () => null, aiLangNote: () => "" });
globalThis.i18nReady = lang === "en"
  ? import("./i18n.js").then((m) => { Object.assign(globalThis, m); }, (e) => { globalThis.reportError?.("loadI18n", e); })
  : Promise.resolve();
