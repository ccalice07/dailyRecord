// 健康日誌 — day form, auto-save, delete, one-tap sleep stamps and naps.
// Loaded by index.html as a classic script; all files share one global scope.
// ---------- day form ----------
function loadDraft() {
  draft = clone(days.get(cur)); draftBase = days.has(cur) ? clone(days.get(cur)) : null;
  draft.sleep = draft.sleep || {}; draft.period = draft.period || {}; draft.health = draft.health || {}; draft.health.symptoms = draft.health.symptoms || []; draft.meals = draft.meals || [];
  dirty = false; clearTimeout(autoTimer); saveFailed = false; editingMeal = null; hideUndo();
  paintDraft();
  $("del").hidden = !days.has(cur); $("delconfirm").hidden = true;
  paintSave();
}
// Puts the whole draft on screen (form fields, meals, naps, scales…).
function paintDraft() {
  FIELDS.forEach(([id, grp, key]) => { const v = draft[grp][key]; $(id).value = v == null ? "" : v; });
  $("h-more").open = paintMoreSum();
  resetNapForm(); paintDuration(); paintMeals(); paintWater(); paintScales(); paintNaps(); paintLastWeight(); paintPeriod(); paintWorkout();
}
// Deleting a meal, nap or exercise shows 「已刪除…・復原」 for 6 seconds; 復原 puts the draft back as it was.
let undoTimer = null, undoDraft = null, undoDate = null;
function undoable(text, change) {
  const before = clone(draft); change();
  undoDraft = before; undoDate = cur; markDirty();
  $("undo-msg").textContent = text; $("undo").hidden = false;
  clearTimeout(undoTimer); undoTimer = setTimeout(hideUndo, 6000);
}
function hideUndo() { clearTimeout(undoTimer); undoDraft = null; const u = $("undo"); if (u) u.hidden = true; }
$("undo-btn").addEventListener("click", () => {
  if (!undoDraft || undoDate !== cur) { hideUndo(); return; }
  draft = undoDraft; hideUndo(); editingMeal = null; paintDraft(); markDirty();
  if (page === "nb") renderNotebook();
  $("savemsg").textContent = "已復原，會自動儲存…";
});
function paintDate() {
  $("date").value = cur;
  const d = parse(cur), today = ymd(new Date());
  $("weekday").textContent = cur === today ? "今天" : WEEK[d.getDay()];
  $("next").disabled = cur >= today;
}
async function goto(d) {
  if (dirty && !(await flushSave()) && !confirmLeave()) return;
  cur = d; paintDate(); loadDraft();
}
let leaveArmed = false;
function confirmLeave() {
  if (leaveArmed) { leaveArmed = false; return true; }
  leaveArmed = true; $("savemsg").textContent = "這天的變更存不起來，再按一次會放棄變更";
  setTimeout(() => { leaveArmed = false; paintSave(); }, 4000);
  return false;
}
$("prev").addEventListener("click", () => goto(shift(cur, -1)));
$("next").addEventListener("click", () => goto(shift(cur, 1)));
$("date").addEventListener("change", () => { const v = $("date").value; if (v) goto(v); else paintDate(); });

// ---------- save / delete ----------
// Auto-save: every change is saved ~1s after the last edit, and right away when leaving the page.
let editVer = 0, autoTimer = null, saveFailed = false;
function markDirty() { dirty = true; editVer++; saveFailed = false; paintSave(); clearTimeout(autoTimer); autoTimer = setTimeout(() => saveDraft(), 1000); }
function flushSave() { clearTimeout(autoTimer); return dirty ? saveDraft() : saveChain.then(() => true, () => true); }
function paintSave() {
  $("save").hidden = !saveFailed || saving;
  $("savemsg").classList.toggle("bad", saveFailed && !saving);
  $("savemsg").textContent = saving ? "儲存中…" : saveFailed ? "儲存失敗，會自動再試一次" : dirty ? "編輯中，會自動儲存…" : days.has(cur) ? "已自動儲存 ✓" : "這天還沒有紀錄，填了就會自動儲存";
  paintHomeSoon(); // js/pages.js: at most once a frame, and only while 首頁 is on screen
}
document.addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden" && dirty) flushSave(); });
window.addEventListener("pagehide", () => { if (dirty) flushSave(); });
const nbHas = (nb) => !!nb && ["notes", "deco", "ink"].some((k) => Array.isArray(nb[k]) && nb[k].length > 0); // 美食手帳
function isEmpty(d) {
  return !Object.keys(d.sleep).length && !d.meals.length && !(d.water > 0) && !nbHas(d.nb) &&
    !(d.period && (d.period.flow > 0 || d.period.pain > 0)) &&
    !Object.keys(d.health).some((k) => {
      const v = d.health[k];
      if (k === "extra") return Array.isArray(v) && v.some((e) => e && e.name);
      if (Array.isArray(v)) return v.length > 0;
      if (v && typeof v === "object") return Object.keys(v).length > 0;
      return v != null;
    });
}
let saveChain = Promise.resolve();
function saveDraft() { saveChain = saveChain.then(doSave, doSave); return saveChain; }
async function doSave() {
  if (!dirty) return true;
  if (trialRefuse()) { dirty = false; loadDraft(); return false; }
  clearTimeout(autoTimer);
  const date = cur, ver = editVer;
  if (isEmpty(draft)) {
    // Everything was cleared: drop the day instead of keeping an empty record.
    if (!days.has(date)) { dirty = false; paintSave(); return true; }
    try {
      if (mode === "db") await col.doc(date).delete();
      days.delete(date); if (mode !== "db") saveLocal();
      if (date === cur && ver === editVer) { dirty = false; $("del").hidden = true; }
      saveFailed = false; paintSave(); renderHistory(); return true;
    } catch (e) { reportError("deleteEmptyDay", e); saveFailed = true; paintSave(); autoTimer = setTimeout(() => saveDraft(), 5000); return false; }
  }
  const body = { ...clone(draft), date, updatedAt: new Date().toISOString() };
  body.meals = body.meals.map(({ _busy, _err, _miss, ...m }) => m);
  if (body.health && Array.isArray(body.health.extra)) {
    body.health.extra = body.health.extra.filter((e) => e && e.name);
    if (!body.health.extra.length) delete body.health.extra;
  }
  saving = true; paintSave();
  let merged = false;
  try {
    if (mode === "db") {
      // Another device may have saved this day since we started editing: merge instead of overwriting.
      const base = date === cur ? draftBase : null;
      let remote = null; try { const s = await col.doc(date).get(); remote = s.exists ? s.data() : null; } catch (e) { reportError("readBeforeMerge", e); remote = days.get(date) || null; }
      if (remote && (!base || remote.updatedAt !== base.updatedAt)) {
        const { date: _d, updatedAt: _u, ...rest } = merge3(base || {}, body, remote);
        Object.assign(body, rest); for (const k of Object.keys(body)) if (!(k in rest) && k !== "date" && k !== "updatedAt") delete body[k];
        merged = true;
      }
      await col.doc(date).set(body);
    }
    else { days.set(date, body); if (!saveLocal()) throw { code: "local" }; }
    days.set(date, body); saving = false; saveFailed = false;
    if (date === cur) {
      draftBase = clone(body); $("del").hidden = false;
      if (ver === editVer) { dirty = false; if (merged) loadDraft(); }
      else { clearTimeout(autoTimer); autoTimer = setTimeout(() => saveDraft(), 1000); }
    }
    paintSave(); renderHistory();
    if (merged && date === cur && !dirty) $("savemsg").textContent = "已和其他裝置的變更合併並儲存 ✓";
    return true;
  } catch (e) {
    reportError("saveDay", e);
    saving = false; saveFailed = true; paintSave();
    if (e && e.code === "quota_exceeded") $("savemsg").textContent = "儲存空間已滿，請刪除一些舊紀錄";
    else { clearTimeout(autoTimer); autoTimer = setTimeout(() => { if (dirty) saveDraft(); }, 5000); }
    return false;
  }
}
$("save").addEventListener("click", () => { clearTimeout(autoTimer); saveDraft(); });

// ---------- one-tap bed / wake stamps (also #sleep / #wake links for phone automations) ----------
// Each "我要睡了" opens a sleep segment, each "我起床了" closes it. A closed segment of 3h+ that is
// the longest of its wake-up day becomes the main sleep (bed/wake); everything else is a nap.
let ready = false, pendingStamp = null;
const OPEN_KEY = "dailyRecord.sleepStart";
const hhmm = (d) => pad(d.getHours()) + ":" + pad(d.getMinutes());
const LAST_KEY = "dailyRecord.lastStamp";
async function readState() {
  if (mode === "db") { const s = await col.doc("_state").get(); const d = s.exists ? s.data() : {}; return { open: d.sleepStart || null, last: d.last || null }; }
  let open = null, last = null;
  try { open = localStorage.getItem(OPEN_KEY); last = JSON.parse(localStorage.getItem(LAST_KEY) || "null"); } catch (e) { reportError("readSleepState", e); }
  return { open, last };
}
async function getOpen() { return (await readState()).open; }
// Writes the open sleep start (or clears it) together with the outcome of this stamp.
async function setOpen(v, last) {
  if (mode === "db") await col.doc("_state").set(Object.assign(v ? { sleepStart: v } : {}, last ? { last } : {}));
  else try {
    v ? localStorage.setItem(OPEN_KEY, v) : localStorage.removeItem(OPEN_KEY);
    if (last) localStorage.setItem(LAST_KEY, JSON.stringify(last));
  } catch (e) { reportError("saveSleepState", e, "睡眠計時沒存起來，這支手機的儲存空間可能滿了"); }
  paintOpen(v); if (last) paintLast(last);
}
async function noteLast(open, last) { try { await setOpen(open, last); } catch (e) { paintLast(last); } }
function paintLast(last) {
  const el = $("stamplast");
  // A failed tap (no bedtime to end, …) is told once in the bottom bar when it happens; it is not kept on the page.
  if (!last || !last.at || !last.ok) { el.hidden = true; paintStampRow(); return; }
  const t = new Date(last.at);
  el.hidden = false; el.classList.toggle("bad", !last.ok);
  el.textContent = "上次自動記錄：" + (t.getMonth() + 1) + "/" + t.getDate() + " " + hhmm(t) + (last.kind === "bed" ? " 入睡，" : " 起床，") + last.msg;
  paintStampRow();
}
// The row holding 上次自動記錄 and 取消計時 hides when both are hidden (done in script, not CSS :has(),
// which older Android browsers and in-app WebViews don't support).
function paintStampRow() { $("stamplast").parentElement.classList.toggle("off", $("stamplast").hidden && $("stamp-cancel").hidden); }
function paintOpen(v) {
  $("stamp-bed").querySelector("small").textContent = v ? "計時中，從 " + hhmm(new Date(v)) + " 開始" : "開始計時";
  $("stamp-wake").querySelector("small").textContent = v ? "結束這段睡眠" : "按「我要睡了」後才能用";
  $("stamp-wake").classList.toggle("wait", !v); // quiet until there is a bedtime to end; still tappable (it explains what to do)
  $("stamp-cancel").hidden = !v; paintStampRow();
  openStart = v || null; paintHome();
}
$("stamp-cancel").addEventListener("click", async () => {
  const at = new Date().toISOString();
  try { await setOpen(null, { kind: "bed", at, ok: true, msg: "已取消計時" }); $("savemsg").textContent = "已取消計時"; }
  catch (e) { $("savemsg").textContent = "取消失敗，請檢查網路後再按一次"; }
});
async function stamp(kind) {
  if (trialRefuse()) return;
  if (!ready) { pendingStamp = kind; $("savemsg").textContent = "讀取紀錄後會記下時間…"; return; }
  const now = new Date(), at = now.toISOString();
  const tell = (msg) => { $("savemsg").textContent = msg; };
  let startIso = null;
  try {
    if (kind === "bed") {
      // A bedtime notification tapped in the morning would start a bogus timer: say so.
      const odd = now.getHours() >= 6 && now.getHours() < 12;
      const warn = "現在是 " + hhmm(now) + "，如果這是昨晚的入睡通知晚點才打開，請按「取消計時」，再手動填昨晚的睡眠";
      const msg = odd ? warn : "🌙 " + hhmm(now) + " 開始計時，醒來後按「我起床了」";
      await setOpen(at, { kind, at, ok: !odd, msg: odd ? warn : "開始計時 ✓" });
      tell(msg); return;
    }
    const state = await readState();
    startIso = state.open;
    const d = ymd(now);
    // The page may have been left open on another day: save that day first instead of giving up.
    const toToday = async () => {
      if (d === cur) return true;
      if (dirty && !isEmpty(draft) && !(await saveDraft())) return false;
      cur = d; paintDate(); loadDraft(); return true;
    };
    if (!startIso) {
      // Woke at the first alarm, then slept on: a later wake within 3 h extends that same sleep.
      const L = state.last;
      if (L && L.kind === "wake" && L.ok && L.seg && L.seg.day === d && now - new Date(L.at) <= 3 * 3600000 && now > new Date(L.at)) {
        if (!(await toToday())) { const msg = "前一天（" + cur + "）有變更存不起來，請檢查網路後再按一次「我起床了」"; tell(msg); await noteLast(null, { kind, at, ok: false, msg, seg: L.seg }); return; }
        const s = draft.sleep, end = hhmm(now), add = Math.round((now - new Date(L.at)) / 60000);
        let hit = null;
        if (L.seg.main && s.bed === L.seg.start && s.wake === L.seg.end) { s.wake = end; hit = sleepMin(s); }
        else { const n = (s.naps || []).find((q) => q.start === L.seg.start && q.end === L.seg.end); if (n) { n.end = end; n.min += add; hit = n.min; s.nap = s.naps.reduce((a, q) => a + q.min, 0); } }
        if (hit != null) {
          FIELDS.forEach(([id, grp, key]) => { if (grp === "sleep") { const v = s[key]; $(id).value = v == null ? "" : v; } });
          paintDuration(); paintNaps(); markDirty();
          if (await saveDraft()) {
            const msg = "又睡了一下，" + (L.seg.main ? "主要睡眠" : "小睡") + "改成 " + L.seg.start + "–" + end + "（" + fmtH(hit) + "）✓";
            tell(msg); await noteLast(null, { kind, at, ok: true, msg, seg: { day: d, start: L.seg.start, end, main: L.seg.main } });
          } else { const msg = "更新起床時間失敗，請檢查網路後再按一次「我起床了」"; tell(msg); paintLast({ kind, at, ok: false, msg }); }
          return;
        }
      }
      const msg = "找不到入睡時間，請先按「我要睡了」，或直接手動填寫"; tell(msg); await noteLast(null, { kind, at, ok: false, msg }); return;
    }
    const start = new Date(startIso), mins = Math.round((now - start) / 60000);
    if (mins < 15) { const msg = "這次只有 " + mins + " 分鐘，不列入紀錄"; tell(msg); await noteLast(null, { kind, at, ok: true, msg }); return; }
    if (mins > 18 * 60) { const msg = "入睡時間 " + hhmm(start) + " 已超過 18 小時，可能忘了按起床，這次不列入，請手動填寫"; tell(msg); await noteLast(null, { kind, at, ok: false, msg }); return; }
    if (!(await toToday())) {
      const msg = "前一天（" + cur + "）有變更存不起來，入睡時間 " + hhmm(start) + " 還保留著，請檢查網路後再按一次「我起床了」";
      tell(msg); await noteLast(startIso, { kind, at, ok: false, msg }); return;
    }
    const backup = clone(draft.sleep);
    const s = draft.sleep, seg = { start: hhmm(start), end: hhmm(now), min: mins };
    s.naps = s.naps || [];
    const mainMin = sleepMin(s);
    let label;
    if (mins >= 180 && (mainMin == null || mins > mainMin)) {
      if (mainMin != null) s.naps.push({ start: s.bed, end: s.wake, min: mainMin });
      s.bed = seg.start; s.wake = seg.end; label = "已記錄主要睡眠 ";
    } else { s.naps.push(seg); label = "已記錄小睡 "; }
    s.nap = s.naps.reduce((a, n) => a + n.min, 0);
    FIELDS.forEach(([id, grp, key]) => { if (grp === "sleep") { const v = s[key]; $(id).value = v == null ? "" : v; } });
    paintDuration(); paintNaps(); markDirty();
    if (await saveDraft()) {
      const msg = label + seg.start + "–" + seg.end + "（" + fmtH(mins) + "）✓";
      tell(msg); await noteLast(null, { kind, at, ok: true, msg, seg: { day: d, start: seg.start, end: seg.end, main: label === "已記錄主要睡眠 " } });
    } else {
      // Undo the segment so a retry doesn't add it twice; keep the start for the retry.
      draft.sleep = backup;
      FIELDS.forEach(([id, grp, key]) => { if (grp === "sleep") { const v = draft.sleep[key]; $(id).value = v == null ? "" : v; } });
      paintDuration(); paintNaps();
      const msg = "記錄失敗，入睡時間 " + seg.start + " 還保留著，請檢查網路後再按一次「我起床了」";
      tell(msg); await noteLast(startIso, { kind, at, ok: false, msg });
    }
  } catch (e) {
    const msg = "記錄失敗" + (startIso ? "，入睡時間還保留著" : "") + "，請檢查網路後再按一次";
    tell(msg); paintLast({ kind, at, ok: false, msg });
  }
}
var napEditing = -1;
function paintNaps() {
  const box = $("naps"), naps = (draft.sleep.naps || []);
  box.innerHTML = ""; box.hidden = !naps.length;
  $("nap").readOnly = naps.length > 0;
  $("nap").title = naps.length ? "由下面的小睡時段自動加總" : "";
  naps.forEach((n, i) => {
    const row = document.createElement("span"); row.className = "napchip num" + (i === napEditing ? " editing" : "");
    const t = document.createElement("button"); t.type = "button"; t.className = "napedit";
    t.textContent = "小睡 " + n.start + "–" + n.end + "（" + n.min + " 分）";
    t.setAttribute("aria-label", "編輯這段小睡 " + n.start + " 到 " + n.end);
    t.addEventListener("click", () => {
      napEditing = i; $("napStart").value = n.start; $("napEnd").value = n.end;
      $("napAdd").textContent = "更新這段"; $("napCancel").hidden = false; paintNapLen(); paintNaps();
    });
    const x = document.createElement("button"); x.type = "button"; x.className = "napx"; x.textContent = "×"; x.setAttribute("aria-label", "刪除這段小睡");
    x.addEventListener("click", () => undoable("已刪除小睡 " + (n.start || "") + (n.end ? "–" + n.end : ""), () => {
      draft.sleep.naps.splice(i, 1);
      draft.sleep.nap = draft.sleep.naps.reduce((a, q) => a + q.min, 0);
      $("nap").value = draft.sleep.nap || ""; resetNapForm(); paintNaps();
    }));
    row.appendChild(t); row.appendChild(x); box.appendChild(row);
  });
}
// manual nap entry: "from HH:MM to HH:MM", crossing midnight allowed
const toMin = (s) => { const [h, m] = s.split(":").map(Number); return h * 60 + m; };
const napLen = (a, b) => (toMin(b) - toMin(a) + 1440) % 1440;
function napMsg(text, err) { const m = $("napMsg"); m.textContent = text; m.classList.toggle("err", !!err); }
function paintNapLen() {
  const a = $("napStart").value, b = $("napEnd").value;
  if (a && b) { const l = napLen(a, b); napMsg(l ? "共 " + fmtH(l) : "開始和結束不能相同", !l); } else napMsg("");
}
function resetNapForm() {
  napEditing = -1; $("napStart").value = ""; $("napEnd").value = "";
  $("napAdd").textContent = "＋ 新增小睡"; $("napCancel").hidden = true; napMsg("");
}
async function addNap() {
  const a = $("napStart").value, b = $("napEnd").value;
  if (!a || !b) { napMsg("請填開始和結束時間", true); return; }
  const min = napLen(a, b);
  if (min < 5) { napMsg("小睡至少要 5 分鐘", true); return; }
  if (min > 720) { napMsg("超過 12 小時，請確認時間；夜間主要睡眠請填在上面的上床／起床", true); return; }
  const s = draft.sleep; s.naps = s.naps || [];
  const seg = { start: a, end: b, min }, editing = napEditing;
  const ov = (x, y) => { const xs = toMin(x.start), ys = toMin(y.start), xe = xs + x.min, ye = ys + y.min;
    return [0, 1440, -1440].some((d) => xs < ye + d && ys + d < xe); };
  const overlap = s.naps.some((n, i) => i !== editing && ov(n, seg));
  if (editing >= 0 && editing < s.naps.length) s.naps[editing] = seg; else s.naps.push(seg);
  s.naps.sort((p, q) => toMin(p.start) - toMin(q.start));
  s.nap = s.naps.reduce((t, n) => t + n.min, 0);
  $("nap").value = s.nap;
  resetNapForm(); paintNaps(); markDirty();
  if (overlap) napMsg("已加入，但和另一段小睡時間重疊，請確認", true);
  if (await saveDraft()) $("savemsg").textContent = (editing >= 0 ? "已更新小睡 " : "已新增小睡 ") + a + "–" + b + "（" + fmtH(min) + "）✓";
}
$("napStart").addEventListener("input", paintNapLen);
$("napEnd").addEventListener("input", paintNapLen);
$("napAdd").addEventListener("click", addNap);
$("napCancel").addEventListener("click", () => { resetNapForm(); paintNaps(); });
$("stamp-bed").addEventListener("click", () => stamp("bed"));
$("stamp-wake").addEventListener("click", () => stamp("wake"));
// ---------- Apple 健康 sleep import (paste box, or #hk=<url-encoded lines> from a Shortcut) ----------
// parseHealthSleep / sleepByDay are in js/lib/healthimport.js. A day's main sleep is filled only when it has
// none; naps are added unless one with the same start is already there. Returns a message for the user.
async function importHealthSleep(text) {
  const byDay = sleepByDay(parseHealthSleep(text));
  if (!byDay.size) return "沒有讀到睡眠資料，請確認每行是「開始,結束」";
  if (dirty) await flushSave();
  let mains = 0, naps = 0;
  for (const [k, got] of [...byDay].sort()) {
    const rec = clone(days.get(k)); rec.sleep = rec.sleep || {};
    const s = rec.sleep; let ch = false;
    if (got.bed && !s.bed && !s.wake) { s.bed = got.bed; s.wake = got.wake; mains++; ch = true; }
    s.naps = s.naps || [];
    for (const n of got.naps) if (!s.naps.some((q) => q.start === n.start)) { s.naps.push(n); naps++; ch = true; }
    if (!s.naps.length) delete s.naps;
    else { s.naps.sort((p, q) => p.start.localeCompare(q.start)); s.nap = s.naps.reduce((t, n) => t + n.min, 0); }
    if (ch) await writeDay(k, rec);
  }
  loadDraft(); renderHistory();
  return mains || naps ? "已匯入 " + mains + " 晚睡眠" + (naps ? "、" + naps + " 段小睡" : "") + " ✓" : "這些睡眠都已經記過了";
}
$("hk-go").addEventListener("click", async () => {
  const msg = $("hk-msg"), btn = $("hk-go"); msg.hidden = false; btn.disabled = true;
  try { msg.textContent = await importHealthSleep($("hk-in").value); if (msg.textContent.includes("✓")) $("hk-in").value = ""; }
  catch (e) { reportError("healthImport", e); msg.textContent = "匯入失敗，請檢查網路後再試一次"; }
  finally { btn.disabled = false; }
});
// Links that write data (#sleep, #wake, #water, #hk=…) are meant for the user's own Shortcuts.
// With a 捷徑安全碼 set (profile.linkKey), only links that carry it (#sleep-<key>, #hk-<key>=…) run by
// themselves; any other such link asks first, so a link someone else sends can't add records.
// Without a key, links run as before. The same action twice within 15 s runs once.
const LINK_NAMES = { sleep: "我要睡了", wake: "我起床了", water: "喝一杯水", hk: "匯入健康 App 的睡眠" };
let linkAction = null;
function readHash() {
  const h = location.hash;
  if (h === "#report") { clearHash(); tab("hist"); setTimeout(() => $("report-card").scrollIntoView({ block: "start" }), 50); return; }
  // #hk (no data): claude.ai passes only a plain #name to the page and the frame can't read the clipboard,
  // so the Shortcut copies the data and opens #hk; the import box opens for the user to paste it.
  if (h === "#hk") {
    clearHash(); show("sleep"); $("hk").open = true;
    setTimeout(() => { $("hk").scrollIntoView({ block: "center" }); $("hk-in").focus(); }, 50);
    toast("長按下面的框選「貼上」，再按「匯入睡眠」"); return;
  }
  const m = h.match(/^#(sleep|wake|water)(?:-([A-Za-z0-9]+))?$/) || h.match(/^#(hk)(?:-([A-Za-z0-9]+))?=(.*)$/s);
  if (!m) return;
  clearHash();
  let text = "";
  if (m[1] === "hk") { try { text = decodeURIComponent(m[3]); } catch (e) { reportError("hkHash", e); } }
  show(m[1] === "water" ? "home" : "sleep");
  linkAction = { kind: m[1], key: m[2] || "", text };
  if (ready && metaLoaded) runLinkAction();
}
function clearHash() { try { history.replaceState(null, "", location.pathname + location.search); } catch (e) { /* sandboxed frame may refuse; the hash just stays */ } }
function runLinkAction() {
  const a = linkAction; linkAction = null; if (!a) return;
  const go = async () => {
    if (trialRefuse()) return; // not counted as done (the 15-second repeat check below)
    try { localStorage.setItem("dailyRecord.lastLink", JSON.stringify({ kind: a.kind, at: Date.now() })); } catch (e) { reportError("lastLink", e); }
    if (a.kind === "water") drinkOne();
    else if (a.kind === "hk") { try { const msg = await importHealthSleep(a.text); $("savemsg").textContent = msg; toast(msg); } catch (e) { reportError("healthImport", e, "匯入睡眠失敗，請再試一次"); } }
    else stamp(a.kind === "sleep" ? "bed" : "wake");
  };
  let last = null; try { last = JSON.parse(localStorage.getItem("dailyRecord.lastLink") || "null"); } catch (e) { reportError("lastLink", e); }
  if (last && last.kind === a.kind && Date.now() - last.at < 15000) { toast("剛剛已經記過「" + LINK_NAMES[a.kind] + "」了"); return; }
  const key = profile && profile.linkKey;
  if (!key || a.key === key) { go(); return; }
  $("linkask-what").textContent = "這個連結要幫你記錄「" + LINK_NAMES[a.kind] + "」，但沒有帶你的捷徑安全碼。要記錄嗎？";
  $("linkask").hidden = false;
  $("linkask-yes").onclick = () => { $("linkask").hidden = true; go(); };
  $("linkask-no").onclick = () => { $("linkask").hidden = true; };
}
window.addEventListener("hashchange", readHash);
function markReady() {
  if (ready) return; ready = true;
  setTimeout(photoSweep, 3000); // 美食手帳: drop photos no meal points to (js/photos.js)
  readState().then((st) => { paintOpen(st.open); paintLast(st.last); }, () => {});
  loadMeta().then(() => {
    paintAvatar();
    document.body.classList.add("ready"); // shows the page (css/app.css)
    return runLinkAction(); // the link key lives in the profile
  }).finally(() => { if (document.documentElement) document.documentElement.dataset.loaded = "1"; }); // records, settings and #link action done: tests and UXcheck wait on this
  paintNudge();
  if (pendingStamp) { const k = pendingStamp; pendingStamp = null; stamp(k); }
  if (pendingWater) { pendingWater = false; drinkOne(); }
}
$("del").addEventListener("click", () => { $("del").hidden = true; $("delconfirm").hidden = false; });
$("del-no").addEventListener("click", () => { $("del").hidden = false; $("delconfirm").hidden = true; });
$("del-yes").addEventListener("click", async () => {
  try {
    if (mode === "db") await col.doc(cur).delete();
    days.delete(cur); if (mode !== "db") saveLocal();
    loadDraft(); renderHistory(); $("savemsg").textContent = "已刪除這天的紀錄";
  } catch (e) { $("savemsg").textContent = "刪除失敗，請稍後再試"; }
});

