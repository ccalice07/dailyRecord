// 健康日誌 — doctor summary, backup, AI health advice, settings.
// Loaded by index.html as a classic script; all files share one global scope.
// ---------- 給醫師看的摘要: plain-text summary of the last 90 days ----------
function doctorSummary() {
  const today = ymd(new Date()), from = shift(today, -89);
  const keys = days.range(from, today), recs = keys.map((k) => days.get(k));
  const L = [], f1 = (v) => v == null ? "—" : v.toFixed(1);
  L.push("【健康摘要】" + from.replace(/-/g, "/") + " – " + today.replace(/-/g, "/") + "（共記錄 " + keys.length + " 天）");
  if (profile.height) L.push("身高 " + profile.height + " cm");
  if (cycleOn()) {
    const ci = cycleInfo(today);
    L.push("", "■ 月經");
    if (!ci) L.push("沒有足夠的經期紀錄。");
    else {
      const starts = ci.starts.slice(-6);
      L.push("最近幾次開始日：" + starts.map((d, i) => d.replace(/-/g, "/") + (ci.lens[ci.lens.length - starts.length + i] ? "（" + ci.lens[ci.lens.length - starts.length + i] + " 天）" : "")).join("、"));
      if (ci.gaps.length) L.push("週期長度：" + ci.gaps.join("、") + " 天（平均 " + ci.cycleLen + " 天）");
      L.push("上次月經第一天：" + ci.starts[ci.starts.length - 1].replace(/-/g, "/") + "，到今天第 " + ci.day + " 天" + (ci.phase === "延遲" ? "，比預計晚 " + (-ci.untilNext) + " 天" : ""));
      const pain = recs.filter((r) => (r.period || {}).pain >= 2).length; if (pain) L.push("中等以上經痛：" + pain + " 天");
    }
  }
  const ws = keys.map((k) => ({ d: k, w: (days.get(k).health || {}).weight })).filter((x) => x.w);
  L.push("", "■ 體重");
  L.push(ws.length ? (ws.length >= 2 ? ws[0].d.slice(5).replace("-", "/") + " " + ws[0].w + " kg → " + ws[ws.length - 1].d.slice(5).replace("-", "/") + " " + ws[ws.length - 1].w + " kg（" + ((ws[ws.length - 1].w - ws[0].w) >= 0 ? "+" : "") + (ws[ws.length - 1].w - ws[0].w).toFixed(1) + " kg）" : ws[0].w + " kg") : "沒有紀錄");
  const ib = ibSorted().filter((e) => e.date >= from).pop();
  if (ib) L.push("InBody " + ib.date.replace(/-/g, "/") + "：" + [ib.weight ? "體重 " + ib.weight + " kg" : "", ib.smm ? "骨骼肌 " + ib.smm + " kg" : "", ib.pbf ? "體脂率 " + ib.pbf + "%" : ""].filter(Boolean).join("、"));
  const sl = recs.map((r) => sleepMin(r.sleep)).filter((m) => m != null);
  L.push("", "■ 睡眠");
  L.push(sl.length ? "平均 " + f1(mean(sl) / 60) + " 小時（" + sl.length + " 晚有紀錄）；少於 6 小時 " + sl.filter((m) => m < 360).length + " 晚" : "沒有紀錄");
  const mo = recs.map((r) => (r.health || {}).mood).filter(Boolean), en = recs.map((r) => (r.health || {}).energy).filter(Boolean);
  L.push("", "■ 心情與精神（1 很差 – 5 很好）");
  L.push(mo.length ? "心情平均 " + f1(mean(mo)) + "，低落以下 " + mo.filter((v) => v <= 2).length + " 天；精神平均 " + f1(mean(en)) : "沒有紀錄");
  const sym = {}; recs.forEach((r) => ((r.health || {}).symptoms || []).forEach((x) => { sym[x] = (sym[x] || 0) + 1; }));
  const top = Object.entries(sym).sort((a, b) => b[1] - a[1]);
  L.push("", "■ 症狀");
  L.push(top.length ? top.map(([x, c]) => x + " " + c + " 天").join("、") : "沒有記錄症狀");
  const ex = recs.filter((r) => { const h = r.health || {}; return h.exercise || (h.workout && h.workout !== "rest"); }).length;
  L.push("", "■ 運動");
  L.push("有運動 " + ex + " 天（約每週 " + f1(ex / 90 * 7) + " 天）");
  const notes = keys.map((k) => { const h = days.get(k).health || {}; return h.note ? k.slice(5).replace("-", "/") + " " + h.note : ""; }).filter(Boolean).slice(-8);
  if (notes.length) L.push("", "■ 備註", ...notes);
  L.push("", "（由健康日誌依自行記錄整理，僅供就診參考）");
  return L.join("\n");
}
$("dr-copy").addEventListener("click", async () => {
  const text = doctorSummary(), msg = $("dr-msg"), out = $("dr-out");
  out.hidden = false; out.value = text; msg.hidden = false;
  try { await navigator.clipboard.writeText(text); msg.textContent = "已複製，可以貼到訊息或備忘錄，下面是內容預覽"; }
  catch (e) { out.focus(); out.select(); msg.textContent = "沒辦法直接複製，請長按下面的文字全選後複製"; }
});

// ---------- backup / restore (copy as JSON text; restore merges, never deletes) ----------
// Every day as { date: record }. The live view only holds the latest DAY_LIMIT days; when it is full, read every
// day once so a backup or export is complete.
async function allRecords() {
  const all = {}; days.sortedKeys().forEach((k) => { all[k] = days.get(k); });
  if (mode === "db" && days.size >= DAY_LIMIT) {
    $("bk-msg").hidden = false; $("bk-msg").textContent = "讀取全部紀錄中…";
    try { const snap = await col.orderBy("date", "asc").get(); snap.docs.forEach((d) => { if (d.exists && d.id[0] !== "_") all[d.id] = d.data(); }); } catch (e) { reportError("backupAll", e, "沒辦法讀到較舊的紀錄，這份備份只有最近 " + DAY_LIMIT + " 天"); }
  }
  return all;
}
$("bk-copy").addEventListener("click", async () => {
  const all = await allRecords();
  const text = JSON.stringify({ app: "health-journal", v: 1, exportedAt: new Date().toISOString(), days: all, profile, inbody });
  const n = Object.keys(all).length, msg = $("bk-msg"), out = $("bk-out"); msg.hidden = false;
  try { await navigator.clipboard.writeText(text); out.hidden = true; msg.textContent = "已複製 " + n + " 天的紀錄，可以貼到「備忘錄」保存"; }
  catch (e) { out.hidden = false; out.value = text; out.focus(); out.select(); msg.textContent = "沒辦法直接複製，請長按下面的文字全選後複製（共 " + n + " 天）"; }
});
// 匯出 CSV: a file download on the self-hosted copy; inside claude.ai (a frame that blocks downloads) it is copied.
$("bk-csv").addEventListener("click", async () => {
  const all = await allRecords(), n = Object.keys(all).length, msg = $("bk-msg"), out = $("bk-out"); msg.hidden = false;
  if (!n) { msg.textContent = "還沒有紀錄可以匯出"; return; }
  const csv = toCSV(Object.entries(all)), framed = window.top !== window.self;
  const tsv = () => toCSV(Object.entries(all), { sep: "\t", bom: false });
  if (!framed) {
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const a = elt("a", { href: url, download: "health-journal-" + ymd(new Date()) + ".csv" });
    document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 10000);
    msg.textContent = "已下載 " + n + " 天的 CSV，可以用 Excel 或 Google 試算表打開"; return;
  }
  try { await navigator.clipboard.writeText(tsv()); out.hidden = true; msg.textContent = "已複製 " + n + " 天的表格，可以直接貼到 Excel 或 Google 試算表"; }
  catch (e) { out.hidden = false; out.value = tsv(); out.focus(); out.select(); msg.textContent = "沒辦法直接複製，請長按下面的文字全選後複製"; }
});
$("bk-go").addEventListener("click", async () => {
  const btn = $("bk-go"), msg = $("bk-in-msg"); msg.hidden = false;
  if (trialOver) { msg.textContent = "試用已結束，登入後才能還原備份"; return; }
  let data; try { data = JSON.parse($("bk-in").value.trim()); } catch (e) { data = null; }
  if (!data || data.app !== "health-journal" || !data.days || typeof data.days !== "object") { msg.textContent = "這不是健康日誌的備份內容，請重新貼上"; btn.textContent = "從備份還原"; delete btn.dataset.armed; return; }
  // Every day goes through cleanDay (js/lib/validate.js): types and sizes are checked before anything is written.
  const clean = {}, bad = [];
  for (const k of Object.keys(data.days)) {
    const c = /^\d{4}-\d{2}-\d{2}$/.test(k) ? cleanDay(data.days[k]) : null;
    if (c) clean[k] = c.rec; else bad.push(k);
  }
  const keys = Object.keys(clean).sort();
  if (!keys.length) { msg.textContent = "備份裡沒有可以還原的紀錄" + (bad.length ? "（" + bad.length + " 天格式不正確）" : ""); return; }
  if (!btn.dataset.armed) { btn.dataset.armed = "1"; btn.textContent = "確定還原 " + keys.length + " 天？"; if (bad.length) msg.textContent = bad.length + " 天格式不正確，會略過：" + bad.slice(0, 5).join("、") + (bad.length > 5 ? "…" : ""); return; }
  delete btn.dataset.armed; btn.disabled = true; msg.textContent = "還原中…";
  if (dirty) await flushSave();
  let added = 0, skipped = 0;
  try {
    for (const k of keys) {
      const rec = { ...clean[k], date: k }, have = days.get(k);
      if (have && String(have.updatedAt || "") >= String(rec.updatedAt || "")) { skipped++; continue; }
      if (mode === "db") await col.doc(k).set(rec);
      days.set(k, rec); added++;
    }
    if (mode !== "db") saveLocal();
    const flat = (o) => Object.fromEntries(Object.entries(o).filter(([k, v]) => k !== "__proto__" && (typeof v === "string" ? v.length <= 200 : typeof v === "number" ? Number.isFinite(v) : typeof v === "boolean") || (Array.isArray(v) && v.length <= 50 && v.every((x) => (x && typeof x === "object") || (typeof x === "string" && x.length <= 300)))));
    if (data.profile && typeof data.profile === "object" && !Array.isArray(data.profile) && !Object.keys(profile).length) { profile = flat(data.profile); delete profile.avatar; if (isAvatar(data.profile.avatar)) profile.avatar = data.profile.avatar; const wkr = cleanWorkouts(data.profile.workouts); if (wkr) profile.workouts = wkr; if (Array.isArray(data.profile.weekPlan)) profile.weekPlan = cleanWeekPlan(data.profile.weekPlan.slice(0, 7), wkr || DEFAULT_WORKOUTS, DEFAULT_PLAN); const nr = data.profile.nutRef; if (nr && typeof nr === "object" && !Array.isArray(nr)) { const c = {}; Object.entries(nr).slice(-300).forEach(([f, n]) => { if (f.length <= 300 && n && typeof n === "object") c[f] = Object.fromEntries(Object.entries(n).filter(([, v]) => typeof v === "number" || typeof v === "boolean")); }); profile.nutRef = c; } await setMeta("profile", profile); }
    if (Array.isArray(data.inbody) && data.inbody.length && !inbody.length) { inbody = data.inbody.slice(0, 200).filter((e) => e && typeof e === "object" && /^\d{4}-\d{2}-\d{2}$/.test(e.date)).map(flat); await setMeta("inbody", { entries: inbody }); }
    msg.textContent = "已還原 " + added + " 天" + (skipped ? "（略過 " + skipped + " 天，這裡的紀錄比較新）" : "") + (bad.length ? "；" + bad.length + " 天格式不正確已略過" : "");
    $("bk-in").value = ""; loadDraft(); renderHistory(); renderInbody(); paintSettings();
  } catch (e) { reportError("restore", e); msg.textContent = "還原到一半失敗（已還原 " + added + " 天），請檢查網路後再試一次"; }
  finally { btn.disabled = false; btn.textContent = "從備份還原"; }
});

// ---------- health advice ----------
const ADV_PROMPT = "你是台灣的營養師兼健康教練。以下是使用者最近 7 天的生活紀錄（JSON，缺的欄位代表沒記）。" +
  "請用繁體中文、親切直接的語氣，根據實際數字給建議：引用具體數字，建議要具體可執行（例如「晚餐後散步 20 分鐘」而不是「多運動」）。" +
  "如果有 inbody（身體組成）資料，請依骨骼肌、體脂肪、內臟脂肪的數值和變化，給蛋白質攝取與肌力訓練等具體建議。" +
  "如果有 cycle（月經週期）資料，請依目前的週期階段和荷爾蒙變化（月經期、濾泡期、排卵期、黃體期）調整飲食、睡眠和運動建議，並說明原因；若 recent_cycle_lengths 彼此相差超過 7 天，或常短於 21 天、長於 35 天，請溫和提醒可能的原因（壓力、睡眠、體重變化）並建議諮詢婦產科。" +
  "睡眠以成人 7–9 小時為參考，喝水以每天約 8 杯為參考；profile 裡有使用者自訂的 sleep_goal_h、water_goal_cups、protein_goal_g 時以目標為準，並說明達成幾天。" +
  "若有 bed_time，看上床時間是否規律（每天相差超過 1 小時就提醒固定作息）。若有 mood_note，溫和地把心情和睡眠、經期、運動的關聯點出來，不要說教。" +
  "不要做醫療診斷；若有持續或令人擔心的症狀，在 see_doctor 說明建議就醫的原因，否則 see_doctor 給空字串。" +
  "請分成睡眠、飲食（含喝水）、身體狀況（心情、精神、體重、運動、症狀、經期）三部分，每部分先說做得好的，再說要調整的；某部分完全沒紀錄就提醒記錄的好處。" +
  "只回 JSON，不要其他文字，格式：{\"summary\":\"兩句話總結這週\",\"sleep\":[\"睡眠建議，2-3 點\"],\"food\":[\"飲食與喝水建議，2-3 點\"],\"body\":[\"身體狀況與運動建議，2-3 點\"],\"tips\":[\"今天就能做的 3 件事\"],\"see_doctor\":\"\"}\n\n紀錄：";
function weekSummary(endDay) {
  const today = endDay || ymd(new Date()), out = [];
  for (let i = 6; i >= 0; i--) {
    const d = shift(today, -i), r = days.get(d); if (!r) continue;
    const s = r.sleep || {}, h = r.health || {}, m = sleepMin(s), n = sumNut(r.meals);
    out.push({
      date: d,
      sleep_hours: m != null ? +(m / 60).toFixed(1) : undefined, bed_time: s.bed || undefined, wake_time: s.wake || undefined, nap_min: s.nap || undefined,
      sleep_quality_1to5: s.quality, night_wakeups: s.wakeups,
      meals: (r.meals || []).map((x) => x.type + "：" + x.food + (x.feel ? "（" + x.feel + "）" : "")),
      kcal: n ? Math.round(n.kcal) : undefined, protein_g: n ? Math.round(n.protein) : undefined,
      carbs_g: n ? Math.round(n.carbs) : undefined, fat_g: n ? Math.round(n.fat) : undefined, sodium_mg: n ? Math.round(n.sodium) : undefined,
      water_cups: r.water || undefined, mood_1to5: h.mood, energy_1to5: h.energy, exercise_min: h.exercise,
      workout: h.workout ? wk(h.workout).full : undefined, workout_sets: h.sets && Object.keys(h.sets).length ? h.sets : undefined,
      workout_extra: (h.extra || []).filter((e) => e && e.name).length ? h.extra.filter((e) => e && e.name).map((e) => e.name + (e.detail ? " " + e.detail : "")) : undefined,
      period_flow: r.period && r.period.flow > 0 ? FLOW[r.period.flow] : undefined,
      period_pain: r.period && r.period.pain > 0 ? PAIN[r.period.pain] : undefined,
      weight_kg: h.weight, mood_note: h.moodNote || undefined, symptoms: (h.symptoms || []).length ? h.symptoms : undefined, note: [s.note, h.note].filter(Boolean).join("；") || undefined,
    });
  }
  return out;
}
function renderAdvice() {
  const box = $("advice"); box.innerHTML = "";
  const when = advice && advice.createdAt ? new Date(advice.createdAt) : null;
  $("m-ai").textContent = when ? "上次：" + (when.getMonth() + 1) + "/" + when.getDate() + " " + hhmm(when) + "・點進去更新" : "一鍵整理睡眠、飲食、身體狀況的建議";
  if (!advice) { box.hidden = true; $("adv-empty").hidden = false; $("adv-btn").textContent = "✨ 一鍵產生 AI 建議"; return; }
  box.hidden = false; $("adv-empty").hidden = true; $("adv-btn").textContent = "✨ 重新產生建議";
  const p = document.createElement("p"); p.className = "sum"; p.textContent = advice.summary || ""; box.appendChild(p);
  [["sleep", "🌙 睡眠", "s"], ["food", "🍱 飲食與喝水", "m"], ["body", "💪 身體狀況", "h"], ["good", "👍 做得好"], ["improve", "🔧 可以改善"], ["tips", "📝 今天就能做"]].forEach(([k, label, cls]) => {
    const list = Array.isArray(advice[k]) ? advice[k] : []; if (!list.length) return;
    const div = document.createElement("div"); const h = document.createElement("h3"); h.textContent = label; if (cls) h.className = cls; div.appendChild(h);
    const ul = document.createElement("ul"); list.forEach((t) => { const li = document.createElement("li"); li.textContent = String(t); ul.appendChild(li); });
    div.appendChild(ul); box.appendChild(div);
  });
  if (advice.see_doctor) { const d = document.createElement("div"); d.className = "doc"; d.textContent = "🩺 " + advice.see_doctor; box.appendChild(d); }
  const f = document.createElement("div"); f.className = "foot";
  f.textContent = (advice.createdAt ? "產生於 " + new Date(advice.createdAt).toLocaleString("zh-TW", { month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit" }) + "，依當時的 " + (advice.daysUsed || "?") + " 天紀錄。" : "") + "由 Claude 產生，僅供參考，不能取代醫師或營養師的建議。";
  box.appendChild(f);
}
let advBusy = false;
// Opening the page from the ☰ menu is the "one tap": generate unless today's advice already exists.
function autoAdvice() {
  if (advBusy || !ready || !sample || !aiAgreed()) return; // automatic: only once the user agreed to AI
  if (advice && advice.createdAt && ymd(new Date(advice.createdAt)) === ymd(new Date())) return;
  $("adv-btn").click();
}
$("adv-btn").addEventListener("click", async () => {
  if (advBusy) return;
  const msg = $("adv-msg"); msg.hidden = false;
  if (!sample) { msg.textContent = aiErrText({ code: "unavailable" }); return; }
  const week = weekSummary();
  if (!week.length) { msg.textContent = "最近 7 天還沒有紀錄，先記錄幾天再來產生建議"; return; }
  advBusy = true; $("adv-btn").disabled = true; msg.textContent = "Claude 正在看你這週的紀錄…";
  const goalInfo = { height_cm: profile.height, goal_weight_kg: profile.goal, water_goal_cups: waterGoal(), sleep_goal_h: sleepGoal(), protein_goal_g: proteinGoal() || undefined, workout_days_per_week_goal: weeklyGoal(), goal_type: INTRO_GOALS[profile.goalType], age_range: profile.ageBand, sex: { f: "female", m: "male" }[sexOf()] };
  const ci = cycleOn() ? cycleInfo(ymd(new Date())) : null;
  const cycle = ci ? { cycle_day: ci.day, phase: ci.phase, next_period: ci.next, avg_cycle_days: ci.cycleLen, avg_period_days: ci.periodLen,
    recent_cycle_lengths: ci.gaps, recent_period_starts: ci.starts.slice(-6), estimated: !ci.measured } : undefined;
  try {
    const ib = ibSorted().slice(-2);
    const r = await askAI(ADV_PROMPT + JSON.stringify({ profile: goalInfo, cycle, inbody: ib.length ? ib : undefined, days: week }) + aiLangNote(uiLang), { cache: false },
      "最近 7 天的紀錄、你的目標，以及有填的身高、年齡區間和生理性別" + (cycle ? "、經期階段" : "") + (ib.length ? "、最近的身體組成" : ""));
    const clean = (a) => (Array.isArray(a) ? a : []).slice(0, 5).map((t) => String(t).slice(0, 200));
    const next = { summary: String(r.summary || "").slice(0, 300), sleep: clean(r.sleep), food: clean(r.food), body: clean(r.body), tips: clean(r.tips),
      see_doctor: String(r.see_doctor || "").slice(0, 300), createdAt: new Date().toISOString(), daysUsed: week.length };
    advice = next; renderAdvice(); msg.hidden = true;
    try { await setMeta("advice", next); } catch (e) { reportError("saveAdvice", e, "建議已產生，但沒存起來，重新整理後會不見"); }
  } catch (e) {
    msg.textContent = aiErrText(e);
  } finally { advBusy = false; $("adv-btn").disabled = false; }
});


// ---------- delete all data (account deletion inside the app) ----------
// Removes every day and every meta doc (_profile, _advice …) of this account, or the local copy.
$("wipe").addEventListener("click", () => { $("wipe-confirm").hidden = false; $("wipe-word").value = ""; $("wipe-go").disabled = true; $("wipe-word").focus(); });
$("wipe-word").addEventListener("input", () => { $("wipe-go").disabled = $("wipe-word").value.trim() !== "刪除"; });
$("wipe-go").addEventListener("click", async () => {
  const msg = $("wipe-msg"), btn = $("wipe-go"); msg.hidden = false; btn.disabled = true; msg.textContent = "刪除中…";
  clearTimeout(autoTimer); dirty = false;
  try {
    if (mode === "db") {
      await deleteAllRecords(col, [...days.keys()]);
    } else {
      Object.keys(localStorage).filter((k) => k === LKEY || (k.startsWith("dailyRecord.") && k !== ERR_KEY)).forEach((k) => localStorage.removeItem(k));
      lockForget(); // the PIN lock header went with them (js/lock.js)
    }
    await photoClear(); // 美食手帳 photos on this phone (js/photos.js)
    days.clear(); profile = {}; advice = null; wkAdvice = null; reports = { weeks: {} }; inbody = [];
    $("wipe-confirm").hidden = true; msg.textContent = "已刪除全部資料";
    loadDraft(); renderHistory(); renderInbody(); renderReport(); renderAdvice(); renderWkAdvice(); paintSettings(); paintCycleMode(); paintHome(); paintLock();
  } catch (e) { reportError("wipe", e); msg.textContent = "刪除到一半失敗，請檢查網路後再按一次（已刪除的不會回來）"; btn.disabled = false; }
});

// ---------- error log (written by reportError in core.js) ----------
$("errlog").addEventListener("toggle", () => {
  if (!$("errlog").open) return;
  const a = readErrors();
  $("errlog-out").value = a.length ? a.map((x) => x.at.slice(0, 16).replace("T", " ") + "  " + x.where + "：" + x.error).join("\n") : "目前沒有錯誤";
});
// What a user pastes when reporting a problem: browser, app version, where it runs, the last 20 errors. No records.
$("errlog-copy").addEventListener("click", async () => {
  const report = { app: "health-journal", version: APP_VERSION, mode, framed: window.top !== window.self, lang: uiLang, ua: navigator.userAgent, at: new Date().toISOString(), errors: readErrors().slice(-20) };
  const text = JSON.stringify(report, null, 1), msg = $("errlog-msg"); msg.hidden = false;
  try { await navigator.clipboard.writeText(text); msg.textContent = "已複製 " + report.errors.length + " 筆錯誤紀錄"; }
  catch (e) { $("errlog-out").value = text; $("errlog-out").focus(); $("errlog-out").select(); msg.textContent = "沒辦法直接複製，請長按上面的文字全選後複製"; }
});
$("errlog-clear").addEventListener("click", () => { try { localStorage.removeItem(ERR_KEY); } catch (e) { reportError("clearErrors", e); } $("errlog-out").value = "目前沒有錯誤"; });

// ---------- 捷徑安全碼 (checked by runLinkAction in day.js) ----------
const APP_URL = "https://claude.ai/artifact/4Rv4KV8EJ3jpjWjC2tCnxJ";
function paintLinkKey() {
  const k = profile && profile.linkKey;
  $("lk-make").textContent = k ? "換一組安全碼" : "產生安全碼"; $("lk-off").hidden = !k; $("lk-urls").hidden = !k;
  $("lk-state").textContent = k ? "已設定。只有帶安全碼的連結會直接記錄：" : "還沒設定。打開帶 #sleep、#wake、#water 的連結就會直接記錄，別人傳給你的連結也一樣。";
  if (k) $("lk-urls").value = ["sleep", "wake", "water"].map((a) => APP_URL + "#" + a + "-" + k).join("\n") + "\n" + "（#hk 不用安全碼：它只打開匯入框，要你自己貼上）";
}
$("linkkey").addEventListener("toggle", paintLinkKey);
$("lk-make").addEventListener("click", async () => {
  const a = new Uint8Array(6); crypto.getRandomValues(a);
  const key = [...a].map((x) => "abcdefghjkmnpqrstuvwxyz23456789"[x % 31]).join("");
  const next = { ...profile, linkKey: key };
  try { await setMeta("profile", next); profile = next; } catch (e) { reportError("linkKey", e, "安全碼沒存起來，請再試一次"); }
  paintLinkKey();
});
$("lk-off").addEventListener("click", async () => {
  const next = { ...profile }; delete next.linkKey;
  try { await setMeta("profile", next); profile = next; } catch (e) { reportError("linkKey", e, "沒有取消成功，請再試一次"); }
  paintLinkKey();
});
