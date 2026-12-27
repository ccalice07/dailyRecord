// 訪客試用 (guest trial) on the self-hosted copy: 7 days on this phone, then read-only until signing in.
// Pure: tested in tests/unit/trial.test.mjs.
import { diffDays } from "./date.js";
import { cleanDay } from "./validate.js";

export const TRIAL_DAYS = 7;
// Day 1 is the first day: 7 left on day 1, 1 left on day 7, over on day 8. A start in the future (clock moved back)
// counts as day 1.
export function trialInfo(start, today, days = TRIAL_DAYS) {
  const used = Math.max(0, diffDays(start, today));
  return { daysLeft: Math.max(0, days - used), over: used >= days };
}

// Moving the trial's days into an account, as 從備份還原 does: a day the account lacks is added, a day this
// phone changed later replaces it, anything else is left alone. Every day goes through cleanDay first.
// local, remote: { "YYYY-MM-DD": record }. Returns { write: [[date, record]], skipped, bad }.
export function planImport(local, remote) {
  const write = [], bad = []; let skipped = 0;
  for (const k of Object.keys(local || {}).sort()) {
    const c = /^\d{4}-\d{2}-\d{2}$/.test(k) ? cleanDay(local[k]) : null;
    if (!c) { bad.push(k); continue; }
    const rec = { ...c.rec, date: k }, have = remote && remote[k];
    if (have && String(have.updatedAt || "") >= String(rec.updatedAt || "")) { skipped++; continue; }
    write.push([k, rec]);
  }
  return { write, skipped, bad };
}
