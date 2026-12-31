// 健康日誌 — workout plan, sets, progress and AI workout advice.
// Loaded by index.html as a classic script; all files share one global scope.
// ---------- workout plan ----------
// Training types come from profile.workouts (edited under 運動計畫 → 自訂訓練項目), else DEFAULT_WORKOUTS
// (js/lib/workouts.js). Deleted types stay in the list with off: true, so old days still show their names.
const DEFAULT_PLAN = ["rest", "A", "stretch", "B", "rest", "A", "cardio"]; // by getDay(): 日一二三四五六
let wkCache = { src: undefined, list: DEFAULT_WORKOUTS };
const wkAll = () => {
  const src = profile && profile.workouts;
  if (src !== wkCache.src) wkCache = { src, list: cleanWorkouts(src) || DEFAULT_WORKOUTS };
  return wkCache.list;
};
const wkList = () => wkAll().filter((t) => !t.off);
const WK_NONE = { id: "", name: "運動", full: "運動", min: 0, strength: false, ex: [] };
const wk = (id) => { const t = wkAll().find((x) => x.id === id); return t ? { ...t, full: t.full || t.name } : WK_NONE; };
const wkKnown = (id) => wkAll().some((x) => x.id === id);
const isStrength = (id) => wk(id).strength;
// The user's own week (運動計畫 → 每週課表, profile.weekPlan), else the default; a day whose type was deleted is 休息.
const weekPlan = () => cleanWeekPlan(profile && profile.weekPlan, wkAll(), DEFAULT_PLAN);
const planOn = (date) => weekPlan()[parse(date).getDay()];
const PHASE_WORKOUT = {
  "月經期": "月經期：前 2–3 天改做散步、伸展或瑜伽就好，經痛或量多就休息。",
  "濾泡期": "濾泡期：體力最好的時候，可以試著加重量或多做幾下。",
  "排卵期": "排卵期：體力還不錯，維持強度，記得充分暖身、多喝水。",
  "黃體期": "黃體期：維持原本重量，可少做一組；經前比較累就改輕鬆有氧。",
  "延遲": "週期比預計晚：特別累或頭暈就降低強度或休息。",
};
function phaseWorkoutTip(d) {
  if (!cycleOn()) return "";
  const ci = cycleInfo(d); return ci ? PHASE_WORKOUT[ci.phase] || "" : "";
}
function paintTypeButtons() {
  const box = $("wk-type"), k = draft && draft.health && draft.health.workout;
  const list = wkList().slice();
  if (k && !list.some((t) => t.id === k) && wkKnown(k)) list.splice(list.length - 1, 0, wk(k)); // a deleted type logged that day
  box.replaceChildren(...list.map((t) => {
    const b = document.createElement("button"); b.type = "button"; b.textContent = t.name; b.dataset.k = t.id;
    b.addEventListener("click", () => {
      const h = draft.health;
      if (h.workout === t.id) delete h.workout;
      else {
        h.workout = t.id;
        if (!(h.exercise > 0) && t.min) { h.exercise = t.min; $("exercise").value = h.exercise; }
      }
      markDirty(); paintWorkout();
    });
    return b;
  }));
}
function lastSet(name, before) {
  const keys = days.sortedKeys().slice(0, lowerBound(days.sortedKeys(), before)).reverse();
  for (const k of keys) { const s = (days.get(k).health || {}).sets; if (s && s[name]) return { d: k, v: s[name] }; }
  return null;
}
// Removing a plan exercise from the record page, and putting a custom one into the plan, edit profile.workouts
// (the same list as 運動計畫 → 自訂訓練項目). Today's logged values stay in the record either way.
let wkSetUndo = null;
async function storeWorkouts(next) {
  const p = { ...profile }; if (next) p.workouts = next; else delete p.workouts;
  await setMeta("profile", p); profile = p;
  if (!wkEditDirty) wkEdit = null;
  if ($("wk-types-edit").open && !wkEditDirty) paintTypesEditor();
  renderPlan(); paintPlanEditor();
}
async function changePlanExercises(k, change) {
  if (trialRefuse()) return false;
  const list = wkCopy(), t = list.find((x) => x.id === k); if (!t) return false;
  const res = change(t);
  if (res === false) return false;
  const next = cleanWorkouts(list); if (!next) return false;
  try { await storeWorkouts(next); return true; }
  catch (e) { reportError("changePlanExercises", e); toast("儲存失敗，請再試一次"); return false; }
}
async function dropFromPlan(k, i) {
  const ex = wk(k).ex[i]; if (!ex) return;
  const v = draft.health.sets && draft.health.sets[ex.name];
  if (v && !confirm("今天已記錄「" + ex.name + " " + v + "」。從課表刪除後，這筆紀錄仍會保留。要刪除嗎？")) return;
  if (await changePlanExercises(k, (t) => { t.ex.splice(i, 1); })) { wkSetUndo = { k, i, ex, d: cur }; paintWorkout(); }
}
async function undoDropFromPlan() {
  const u = wkSetUndo; if (!u) return;
  const ok = await changePlanExercises(u.k, (t) => { if (t.ex.some((e) => e.name === u.ex.name)) return false; t.ex.splice(Math.min(u.i, t.ex.length), 0, { ...u.ex }); });
  wkSetUndo = null; paintWorkout(); if (ok) toast("已復原「" + u.ex.name + "」");
}
async function addToPlan(k, e) {
  const name = (e.name || "").trim(), t = wk(k);
  if (!name) return;
  if (t.ex.some((x) => x.name === name)) { toast("「" + t.name + "」的課表裡已經有「" + name + "」"); return; }
  if (t.ex.length >= WK_LIMITS.ex) { toast("一個課表最多 " + WK_LIMITS.ex + " 個動作"); return; }
  if (!(await changePlanExercises(k, (x) => { x.ex.push({ name: name.slice(0, WK_LIMITS.exName), target: "", note: "" }); }))) return;
  const h = draft.health;
  if (e.detail) { h.sets = h.sets || {}; h.sets[name] = e.detail.slice(0, 40); }
  h.extra = (h.extra || []).filter((x) => x !== e);
  markDirty(); paintWorkout();
  toast("已把「" + name + "」加入" + t.name + "的課表");
}
function paintWkSum() {
  const h = draft.health;
  $("wk-more-sum").textContent = [h.workout ? wk(h.workout).name : "", h.exercise > 0 ? "運動 " + h.exercise + " 分" : ""].filter(Boolean).join("・") || "還沒記";
}
function paintWorkout() {
  const h = draft.health, k = h.workout;
  paintWkSum();
  paintTypeButtons();
  if (wkSetUndo && wkSetUndo.d !== cur) wkSetUndo = null; // another day: the undo line goes away
  [...$("wk-type").children].forEach((b) => b.setAttribute("aria-pressed", b.dataset.k === k ? "true" : "false"));
  const planned = planOn(cur), tip = phaseWorkoutTip(cur);
  $("wk-label").textContent = cur === ymd(new Date()) ? "今天的訓練" : "這天的訓練";
  $("wk-return").hidden = wkReturn !== "plan";
  $("wk-hint").textContent = "計畫：" + WEEK[parse(cur).getDay()] + "排的是「" + wk(planned).full + "」" + (tip ? "。" + tip : "");
  const box = $("wk-sets"); box.innerHTML = "";
  const ex = k && isStrength(k) ? wk(k).ex : [];
  if (wkSetUndo && wkSetUndo.k !== k) wkSetUndo = null;
  box.hidden = !ex.length;
  ex.forEach(({ name, target, note }, i) => {
    const row = document.createElement("div"); row.className = "wk-set";
    const info = document.createElement("div");
    const b = document.createElement("b"); b.textContent = name + (target ? " " + target : "");
    const last = lastSet(name, cur);
    const s = document.createElement("small"); s.textContent = [last ? "上次 " + md(last.d) + "：" + last.v : "", note].filter(Boolean).join(" · ");
    info.append(b, s);
    const inp = document.createElement("input"); inp.type = "text"; inp.id = "wk-set-" + k + "-" + i; inp.maxLength = 40;
    inp.placeholder = "例：4kg×12"; inp.setAttribute("aria-label", name + " 今天的重量和次數");
    inp.value = (h.sets && h.sets[name]) || "";
    inp.addEventListener("input", () => {
      h.sets = h.sets || {};
      const v = inp.value.trim(); if (v) h.sets[name] = v; else delete h.sets[name];
      markDirty();
    });
    const x = document.createElement("button"); x.type = "button"; x.textContent = "×"; x.id = "wk-set-del-" + i;
    x.setAttribute("aria-label", "從課表刪除 " + name);
    x.addEventListener("click", () => dropFromPlan(k, i));
    row.append(info, inp, x); box.appendChild(row);
  });
  if (wkSetUndo && wkSetUndo.k === k) {
    const u = document.createElement("p"); u.className = "wk-set-undo"; u.id = "wk-set-undo";
    const t = document.createElement("span"); t.textContent = "已從「" + wk(k).name + "」刪除「" + wkSetUndo.ex.name + "」";
    const b = document.createElement("button"); b.type = "button"; b.textContent = "復原"; b.id = "wk-set-undo-btn";
    b.addEventListener("click", undoDropFromPlan);
    u.append(t, b); box.appendChild(u); box.hidden = false;
  }
  paintExtra();
}
// user-defined exercises: health.extra = [{ name, detail }]
function lastExtra(name, before) {
  if (!name) return null;
  const keys = days.sortedKeys().slice(0, lowerBound(days.sortedKeys(), before)).reverse();
  for (const k of keys) {
    const x = ((days.get(k).health || {}).extra || []).find((e) => e && e.name === name);
    if (x) return { d: k, v: x.detail || "有做" };
    const s = (days.get(k).health || {}).sets; if (s && s[name]) return { d: k, v: s[name] };
  }
  return null;
}
function paintNames() {
  const set = new Set();
  days.forEach((r) => ((r.health || {}).extra || []).forEach((e) => e && e.name && set.add(e.name)));
  const dl = $("wk-names"); dl.innerHTML = "";
  [...set].sort().forEach((n) => { const o = document.createElement("option"); o.value = n; dl.appendChild(o); });
}
function paintExtra() {
  const h = draft.health, k = h.workout, box = $("wk-extra"), strong = isStrength(k);
  box.innerHTML = ""; box.hidden = !k || k === "rest";
  if (box.hidden) return;
  paintNames();
  const lbl = document.createElement("div"); lbl.className = "lbl";
  lbl.textContent = strong ? "其他動作（自訂）" : "做了什麼運動（自訂）";
  box.appendChild(lbl);
  const list = h.extra || [];
  list.forEach((e, i) => {
    const row = document.createElement("div"); row.className = "wk-x";
    const n = document.createElement("input"); n.type = "text"; n.id = "wk-x-name-" + i; n.maxLength = 30; n.value = e.name || "";
    n.placeholder = strong ? "動作，例：二頭彎舉" : "例：飛輪、跳舞、游泳"; n.setAttribute("list", "wk-names"); n.setAttribute("aria-label", "運動名稱");
    const d = document.createElement("input"); d.type = "text"; d.id = "wk-x-det-" + i; d.maxLength = 40; d.value = e.detail || "";
    d.placeholder = strong ? "3kg×12×3" : "30 分"; d.setAttribute("aria-label", "重量、次數或時間");
    const x = document.createElement("button"); x.type = "button"; x.textContent = "×"; x.setAttribute("aria-label", "刪除這個動作");
    const hint = document.createElement("small");
    const paintHint = () => { const l = lastExtra(n.value.trim(), cur); hint.textContent = l ? "上次 " + md(l.d) + "：" + l.v : ""; hint.hidden = !l; };
    n.addEventListener("input", () => { e.name = n.value.trim(); markDirty(); paintHint(); });
    d.addEventListener("input", () => { e.detail = d.value.trim(); markDirty(); });
    x.addEventListener("click", () => undoable("已刪除動作" + (e.name ? "：" + e.name : ""), () => { h.extra.splice(i, 1); paintExtra(); }));
    paintHint();
    const tocal = document.createElement("button"); tocal.type = "button"; tocal.className = "tocal"; tocal.textContent = "＋課表";
    const paintToCal = () => { tocal.hidden = !strong || !n.value.trim(); tocal.setAttribute("aria-label", "把 " + n.value.trim() + " 加入" + wk(k).name + "的課表"); };
    n.addEventListener("input", paintToCal); paintToCal();
    tocal.id = "wk-x-cal-" + i;
    tocal.addEventListener("click", () => addToPlan(k, e));
    row.append(n, d, tocal, x, hint); box.appendChild(row);
  });
  const add = document.createElement("button"); add.type = "button"; add.className = "btn add"; add.textContent = "＋ 新增其他動作";
  add.addEventListener("click", () => {
    h.extra = h.extra || []; h.extra.push({ name: "", detail: "" }); paintExtra();
    const inp = $("wk-x-name-" + (h.extra.length - 1)); if (inp) inp.focus();
  });
  box.appendChild(add);
}

// ---------- workout advice ----------
let wkAdvice = null;
const WK_ADV_PROMPT = "你是台灣的運動教練兼營養師。使用者的運動計畫目標是增加骨骼肌、加強上半身，每週約 3 次肌力訓練加 2 次輕鬆活動，有氧不要過量；使用者自訂的訓練項目和動作在 plan_types。" +
  "以下 JSON 有：today（今天的睡眠、精神、心情、症狀、經期）、plan_today（今天原本排的課表）、workouts（最近 28 天的運動紀錄，含動作、重量次數、自訂動作）、week_counts（每週肌力次數）、inbody（最近的身體組成）、cycle（月經週期階段）。" +
  "請用繁體中文、具體可照做的方式回答，引用使用者的實際紀錄（日期、重量、次數），根據今天的狀態調整強度：睡不好、精神差、經期前幾天或有不適就降低強度或建議休息；狀態好且某動作已能輕鬆做到上限次數，就建議加重量或次數。" +
  "連續多天沒運動要溫和鼓勵、從輕量開始。不要做醫療診斷，有疼痛或不適持續請就醫。" +
  "只回 JSON，不要其他文字，格式：{\"summary\":\"兩句話總結最近的運動狀況\",\"today\":\"今天建議怎麼練：做哪一課表或休息、強度、要注意什麼，2-3 句\"," +
  "\"progress\":[\"進步或做得好的地方，1-3 點\"],\"adjust\":[\"下次怎麼調整重量、次數、頻率或動作，2-3 點\"],\"recovery\":[\"配合訓練的飲食、睡眠、恢復建議，2-3 點\"],\"caution\":\"需要注意的事，沒有就空字串\"}\n\n資料：";
function workoutData() {
  const today = ymd(new Date()), t = days.get(today) || {}, s = t.sleep || {}, h = t.health || {}, m = sleepMin(s);
  const workouts = [];
  for (let i = 27; i >= 0; i--) {
    const d = shift(today, -i), r = days.get(d); if (!r) continue;
    const hh = r.health || {};
    const extra = (hh.extra || []).filter((e) => e && e.name).map((e) => e.name + (e.detail ? " " + e.detail : ""));
    if (!hh.workout && !(hh.exercise > 0) && !extra.length) continue;
    workouts.push({ date: d, workout: hh.workout ? wk(hh.workout).full : undefined, minutes: hh.exercise,
      sets: hh.sets && Object.keys(hh.sets).length ? hh.sets : undefined, extra: extra.length ? extra : undefined, energy_1to5: hh.energy });
  }
  const weekCounts = [];
  for (let w = 3; w >= 0; w--) {
    const start = shift(mondayOf(today), -7 * w); let n = 0;
    for (let i = 0; i < 7; i++) { const w = ((days.get(shift(start, i)) || {}).health || {}).workout; if (w && isStrength(w)) n++; }
    weekCounts.push({ week_of: start, strength_sessions: n, active_days: activeDaysOfWeek(days, start), goal_days: weeklyGoal() });
  }
  const ci = cycleOn() ? cycleInfo(today) : null;
  return {
    date: today, goal: INTRO_GOALS[profile.goalType], age_range: profile.ageBand, weekly_goal_days: weeklyGoal(),
    today: { sleep_hours: m != null ? +(m / 60).toFixed(1) : undefined, sleep_quality_1to5: s.quality, nap_min: s.nap || undefined,
      energy_1to5: h.energy, mood_1to5: h.mood, symptoms: (h.symptoms || []).length ? h.symptoms : undefined,
      period_flow: t.period && t.period.flow > 0 ? FLOW[t.period.flow] : undefined, period_pain: t.period && t.period.pain > 0 ? PAIN[t.period.pain] : undefined,
      logged_workout: h.workout ? wk(h.workout).full : undefined },
    plan_today: wk(planOn(today)).full,
    plan_types: wkList().map((t) => ({ name: t.full || t.name, strength: t.strength || undefined, exercises: t.ex.length ? t.ex.map((e) => e.name + (e.target ? " " + e.target : "")) : undefined })),
    workouts, week_counts: weekCounts,
    inbody: ibSorted().slice(-2).map((e) => ({ date: e.date, weight: e.weight, smm: e.smm, fatMass: e.fatMass, pbf: e.pbf })),
    cycle: ci ? { cycle_day: ci.day, phase: ci.phase } : undefined,
    sex: { f: "female", m: "male" }[sexOf()],
  };
}
function renderWkAdvice() {
  const box = $("wk-adv"); box.innerHTML = "";
  if (!wkAdvice) { box.hidden = true; $("wk-adv-empty").hidden = false; $("wk-adv-btn").textContent = "產生今天的運動建議"; return; }
  box.hidden = false; $("wk-adv-empty").hidden = true; $("wk-adv-btn").textContent = "重新產生運動建議";
  const p = document.createElement("p"); p.className = "sum"; p.textContent = wkAdvice.summary || ""; box.appendChild(p);
  if (wkAdvice.today) {
    const d = document.createElement("div"); const h = document.createElement("h3"); h.textContent = "🏋️ 今天怎麼練";
    const t = document.createElement("p"); t.className = "wk-hint"; t.textContent = wkAdvice.today; d.append(h, t); box.appendChild(d);
  }
  [["progress", "📈 進步的地方"], ["adjust", "🔧 下次怎麼調整"], ["recovery", "🍚 飲食與恢復"]].forEach(([k, label]) => {
    const list = Array.isArray(wkAdvice[k]) ? wkAdvice[k] : []; if (!list.length) return;
    const div = document.createElement("div"); const h = document.createElement("h3"); h.textContent = label; div.appendChild(h);
    const ul = document.createElement("ul"); list.forEach((t) => { const li = document.createElement("li"); li.textContent = String(t); ul.appendChild(li); });
    div.appendChild(ul); box.appendChild(div);
  });
  if (wkAdvice.caution) { const d = document.createElement("div"); d.className = "doc"; d.textContent = "⚠️ " + wkAdvice.caution; box.appendChild(d); }
  const f = document.createElement("div"); f.className = "foot";
  f.textContent = (wkAdvice.createdAt ? "產生於 " + new Date(wkAdvice.createdAt).toLocaleString("zh-TW", { month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit" }) + "，依當時 " + (wkAdvice.sessions || 0) + " 筆運動紀錄。" : "") + "由 Claude 產生，僅供參考；有疼痛或不適請停止運動並就醫。";
  box.appendChild(f);
}
let wkAdvBusy = false;
$("wk-adv-btn").addEventListener("click", async () => {
  if (wkAdvBusy) return;
  const msg = $("wk-adv-msg"); msg.hidden = false;
  if (!sample) { msg.textContent = aiErrText({ code: "unavailable" }); return; }
  const data = workoutData();
  wkAdvBusy = true; $("wk-adv-btn").disabled = true;
  msg.textContent = data.workouts.length ? "Claude 正在看你最近 " + data.workouts.length + " 筆運動紀錄…" : "還沒有運動紀錄，Claude 會依今天的狀態給你開始的建議…";
  try {
    const r = await askAI(WK_ADV_PROMPT + JSON.stringify(data) + aiLangNote(uiLang), { cache: false }, "最近的運動紀錄和今天的狀態");
    const clean = (a) => (Array.isArray(a) ? a : []).slice(0, 4).map((t) => String(t).slice(0, 220));
    const next = { summary: String(r.summary || "").slice(0, 300), today: String(r.today || "").slice(0, 400), progress: clean(r.progress),
      adjust: clean(r.adjust), recovery: clean(r.recovery), caution: String(r.caution || "").slice(0, 300),
      createdAt: new Date().toISOString(), sessions: data.workouts.length };
    wkAdvice = next; renderWkAdvice(); msg.hidden = true;
    try { await setMeta("workoutAdvice", next); } catch (e) { reportError("saveWkAdvice", e, "運動建議已產生，但沒存起來"); }
  } catch (e) {
    msg.textContent = aiErrText(e);
  } finally { wkAdvBusy = false; $("wk-adv-btn").disabled = false; }
});
function renderPlan() {
  const today = ymd(new Date());
  const monday = mondayOf(today);
  const weekBox = $("wk-week"); weekBox.innerHTML = "";
  let strength = 0, active = 0;
  for (let i = 0; i < 7; i++) {
    const d = shift(monday, i), dow = parse(d).getDay(), plan = wk(planOn(d));
    const r = days.get(d), h = (r && r.health) || {};
    const did = h.workout && h.workout !== "rest" ? wk(h.workout) : (h.exercise > 0 ? { name: "運動" } : null);
    if (h.workout && isStrength(h.workout)) strength++;
    if (did) active++;
    const c = document.createElement("button"); c.type = "button"; c.dataset.d = d; c.className = "wk-day" + (d === today ? " today" : "") + (did ? " done" : "");
    const a = document.createElement("span"); a.className = "d"; a.textContent = WEEK[dow].slice(1);
    const p = document.createElement("span"); p.className = "p"; p.textContent = plan.name.replace(/^肌力 /, "");
    const m = document.createElement("span"); m.className = "m"; m.textContent = did ? "✓" : (d < today && planOn(d) !== "rest" ? "·" : "");
    c.title = did ? "完成：" + did.name : "計畫：" + plan.full;
    c.addEventListener("click", () => openWkDay(d, c));
    // the accessible name starts with what is on screen (一 A ✓), then the date and plan for screen readers
    const sr = document.createElement("span"); sr.className = "sr-only"; sr.textContent = " " + md(d) + "，" + (did ? "完成：" + did.name : "計畫：" + plan.full);
    c.append(a, p, m, sr); weekBox.appendChild(c);
  }
  const wg = weeklyGoal();
  $("wk-count").textContent = "本週已完成 " + strength + "／3 次肌力訓練，運動 " + active + "／" + wg + " 天" + (active >= wg ? "，達成每週目標 🎉" : "，還差 " + (wg - active) + " 天") + "。";
  const tip = phaseWorkoutTip(today);
  $("wk-today").textContent = "今天：" + wk(planOn(today)).full + (tip ? "。" + tip : "");
  const plans = $("wk-plans");
  plans.replaceChildren();
  wkList().filter((t) => t.strength && t.ex.length).forEach((t) => {
    const h = document.createElement("h3"); h.textContent = t.full || t.name;
    const tb = document.createElement("table"); tb.className = "wk-table";
    t.ex.forEach(({ name, target, note }) => {
      const tr = document.createElement("tr");
      const a = document.createElement("td"); a.textContent = name;
      if (note) { const sm = document.createElement("small"); sm.textContent = "（" + note + "）"; a.appendChild(sm); }
      const b = document.createElement("td"); b.textContent = target;
      tr.append(a, b); tb.appendChild(tr);
    });
    plans.append(h, tb);
  });
  const ib = ibSorted(), lastIb = ib[ib.length - 1];
  if (lastIb) {
    const due = shift(lastIb.date, 70);
    $("wk-inbody").textContent = "上次 InBody：" + lastIb.date.replace(/-/g, "/") + "（骨骼肌 " + (lastIb.smm != null ? lastIb.smm + " kg" : "—") + "）。建議 " +
      due.replace(/-/g, "/") + " 前後再量一次，目標骨骼肌增加 0.5–1 kg。";
  } else $("wk-inbody").textContent = "";
}

// 自訂每週課表: one select per day (Mon–Sun), saved as profile.weekPlan in getDay() order (日一二三四五六).
const PLAN_DAYS = [1, 2, 3, 4, 5, 6, 0];
function paintPlanEditor() {
  const box = $("wk-plan-days"), plan = weekPlan();
  box.replaceChildren(...PLAN_DAYS.map((dow) => elt("label", { className: "f" }, WEEK[dow],
    elt("select", { id: "wk-plan-" + dow }, wkList().map((t) => elt("option", { value: t.id, selected: plan[dow] === t.id }, t.name))))));
}
$("wk-plan-edit").addEventListener("toggle", () => { if ($("wk-plan-edit").open) { paintPlanEditor(); $("wk-plan-msg").hidden = true; } });
async function savePlan(next, done) {
  const msg = $("wk-plan-msg"); msg.hidden = false;
  try {
    const p = { ...profile }; if (next) p.weekPlan = next; else delete p.weekPlan;
    await setMeta("profile", p); profile = p;
    msg.textContent = done; renderPlan(); paintWorkout(); paintPlanEditor();
  } catch (e) { reportError("savePlan", e); msg.textContent = "儲存失敗，請再試一次"; }
}
$("wk-plan-save").addEventListener("click", () => {
  const next = cleanWeekPlan(DEFAULT_PLAN.map((d, dow) => $("wk-plan-" + dow).value), wkAll(), DEFAULT_PLAN);
  const strength = next.filter(isStrength).length;
  savePlan(next, "已儲存課表 ✓" + (strength > 4 ? "（肌力訓練超過 4 天，記得安排休息讓肌肉恢復）" : strength === 0 ? "（沒有肌力訓練日，想增肌可以排 2–3 天）" : ""));
});
$("wk-plan-reset").addEventListener("click", () => savePlan(null, "已恢復預設課表"));

// 自訂訓練項目: edit a copy of the list, then 儲存 writes profile.workouts (synced with the account).
let wkEdit = null, wkEditDirty = false;
const wkCopy = () => wkAll().map((t) => ({ ...t, ex: t.ex.map((e) => ({ ...e })) }));
function wkTypesMsg(text) { const m = $("wk-types-msg"); m.textContent = text; m.hidden = !text; }
function wkTouch() { wkEditDirty = true; wkTypesMsg("還沒儲存"); }
function paintTypesEditor() {
  if (!wkEdit) wkEdit = wkCopy();
  const live = wkEdit.filter((t) => !t.off);
  const ibtn = (text, label, on, cls) => {
    const b = elt("button", { type: "button", className: "wk-ibtn" + (cls ? " " + cls : ""), textContent: text });
    b.setAttribute("aria-label", label); b.addEventListener("click", on); return b;
  };
  $("wk-types").replaceChildren(...live.map((t, i) => {
    const card = elt("div", { className: "wk-tcard" });
    const name = elt("input", { type: "text", id: "wk-t-name-" + i, maxLength: WK_LIMITS.name, value: t.name, placeholder: "名稱，例：瑜伽" });
    name.setAttribute("aria-label", "訓練項目名稱");
    name.addEventListener("input", () => { t.name = name.value; delete t.full; wkTouch(); });
    const min = elt("input", { type: "number", id: "wk-t-min-" + i, min: 0, max: WK_LIMITS.min, inputMode: "numeric", value: t.min || "", placeholder: "分鐘" });
    min.setAttribute("aria-label", t.name + " 每次幾分鐘"); min.disabled = t.id === "rest";
    min.addEventListener("input", () => { t.min = +min.value || 0; wkTouch(); });
    const move = (d) => () => {
      const a = wkEdit.indexOf(t), b = wkEdit.indexOf(live[i + d]);
      [wkEdit[a], wkEdit[b]] = [wkEdit[b], wkEdit[a]]; wkTouch(); paintTypesEditor();
    };
    const up = ibtn("↑", "往上移", move(-1)); up.disabled = i === 0;
    const down = ibtn("↓", "往下移", move(1)); down.disabled = i === live.length - 1;
    const del = ibtn("×", "刪除 " + t.name, () => {
      if (t.isNew) wkEdit.splice(wkEdit.indexOf(t), 1); else t.off = true;
      wkTouch(); paintTypesEditor(); wkTypesMsg("已刪除「" + (t.name || "未命名") + "」，按「儲存」才會生效；按「取消修改」可以復原");
    }, "del");
    del.id = "wk-t-del-" + i;
    if (t.id === "rest") del.hidden = true;
    card.append(elt("div", { className: "wk-trow" }, name, min, up, down, del));
    if (t.id === "rest") { card.append(elt("small", { className: "fieldlabel", textContent: "休息日不能刪除，可以改名" })); return card; }
    const sw = elt("input", { type: "checkbox", id: "wk-t-str-" + i, checked: !!t.strength });
    sw.addEventListener("change", () => { t.strength = sw.checked; wkTouch(); paintTypesEditor(); });
    card.append(elt("label", { className: "f check" }, sw, "肌力訓練（列出動作，記錄重量和次數）"));
    if (!t.strength) return card;
    const exs = elt("div", { className: "wk-exs" });
    t.ex.forEach((e, j) => {
      const field = (key, n, ph, label, cls) => {
        const f = elt("input", { type: "text", id: "wk-e-" + key + "-" + i + "-" + j, maxLength: n, value: e[key] || "", placeholder: ph });
        if (cls) f.className = cls;
        f.setAttribute("aria-label", label); f.addEventListener("input", () => { e[key] = f.value; wkTouch(); }); return f;
      };
      const x = ibtn("×", "刪除動作 " + (e.name || ""), () => { t.ex.splice(j, 1); wkTouch(); paintTypesEditor(); }, "del");
      x.id = "wk-e-del-" + i + "-" + j;
      exs.append(elt("div", { className: "wk-erow" }, field("name", WK_LIMITS.exName, "動作，例：二頭彎舉", "動作名稱"),
        field("target", WK_LIMITS.target, "例：3×12", "目標組數次數"), x,
        field("note", WK_LIMITS.note, "備註（可不填）", "動作備註", "note")));
    });
    const add = elt("button", { type: "button", className: "btn add", id: "wk-e-add-" + i, textContent: "＋ 新增動作" });
    add.disabled = t.ex.length >= WK_LIMITS.ex;
    add.addEventListener("click", () => { t.ex.push({ name: "", target: "", note: "" }); wkTouch(); paintTypesEditor(); const f = $("wk-e-name-" + i + "-" + (t.ex.length - 1)); if (f) f.focus(); });
    card.append(exs, add);
    return card;
  }));
  $("wk-t-add").disabled = live.length >= WK_LIMITS.types;
}
$("wk-types-edit").addEventListener("toggle", () => {
  if ($("wk-types-edit").open) { if (!wkEditDirty) { wkEdit = null; wkTypesMsg(""); } paintTypesEditor(); }
});
$("wk-t-add").addEventListener("click", () => {
  const rest = wkEdit.findIndex((t) => t.id === "rest");
  const t = { id: "c" + Date.now().toString(36), name: "", min: 30, strength: false, ex: [], isNew: true };
  wkEdit.splice(rest < 0 ? wkEdit.length : rest, 0, t); wkTouch(); paintTypesEditor();
  const live = wkEdit.filter((x) => !x.off), f = $("wk-t-name-" + live.indexOf(t)); if (f) f.focus();
});
$("wk-t-undo").addEventListener("click", () => { wkEdit = null; wkEditDirty = false; paintTypesEditor(); wkTypesMsg("已取消修改"); });
async function saveWorkouts(next, done) {
  try {
    const p = { ...profile }; if (next) p.workouts = next; else delete p.workouts;
    await setMeta("profile", p); profile = p;
    wkEdit = null; wkEditDirty = false;
    paintTypesEditor(); paintPlanEditor(); renderPlan(); paintWorkout(); wkTypesMsg(done);
  } catch (e) { reportError("saveWorkouts", e); wkTypesMsg("儲存失敗，請再試一次"); }
}
$("wk-t-save").addEventListener("click", () => {
  const draftList = wkEdit.map((t) => ({ ...t, name: (t.name || "").trim(), ex: t.ex.map((e) => ({ name: (e.name || "").trim(), target: (e.target || "").trim(), note: (e.note || "").trim() })).filter((e) => e.name) }));
  const bad = workoutProblems(draftList);
  if (bad.length) { wkTypesMsg("沒辦法儲存：" + bad.join("；")); return; }
  const next = cleanWorkouts(draftList.map(({ isNew, ...t }) => t));
  if (!next) { wkTypesMsg("沒辦法儲存，請檢查內容"); return; }
  saveWorkouts(next, "已儲存訓練項目 ✓");
});
$("wk-t-reset").addEventListener("click", () => saveWorkouts(null, "已恢復預設的訓練項目"));

// 運動計畫: tap a day of the week to see what was done (修改 opens that day's 身體狀況) or, for a day still to come,
// what is planned, with a select that changes that weekday in the week plan.
let wkDayOpen = null, wkReturn = null;
function wkDayLine(label, value) {
  const p = document.createElement("p"); const b = document.createElement("b"); b.textContent = label + "　";
  p.append(b, value); return p;
}
function openWkDay(d, from) {
  const today = ymd(new Date()), future = d > today, dow = parse(d).getDay(), planned = wk(planOn(d));
  wkDayOpen = { d, from };
  $("wkday-h").textContent = WEEK[dow] + " " + md(d) + (d === today ? "（今天）" : future ? "（還沒到）" : "");
  const body = $("wkday-body"); body.replaceChildren();
  $("wkday-msg").hidden = true;
  if (future) {
    body.append(wkDayLine("計畫", planned.full));
    if (planned.strength && planned.ex.length) {
      const ul = document.createElement("ul"); ul.className = "wkday-list";
      planned.ex.forEach((e) => { const li = document.createElement("li"); li.textContent = e.name + (e.target ? "　" + e.target : ""); ul.appendChild(li); });
      body.append(ul);
    }
    $("wkday-plan").replaceChildren(...wkList().map((t) => elt("option", { value: t.id, selected: t.id === planOn(d) }, t.name)));
    $("wkday-plan-note").textContent = "會改每週課表：之後每個" + WEEK[dow] + "都照這個排。";
    $("wkday-planrow").hidden = false; $("wkday-save").hidden = false; $("wkday-edit").hidden = true;
  } else {
    const r = days.get(d), h = (r && r.health) || {};
    const sets = Object.entries(h.sets || {}), extra = (h.extra || []).filter((e) => e && e.name);
    const any = h.workout || h.exercise > 0 || sets.length || extra.length;
    if (!any) {
      const p = document.createElement("p"); p.className = "empty"; p.textContent = "這天還沒有運動紀錄。"; body.append(p);
    } else {
      body.append(wkDayLine("訓練", h.workout ? wk(h.workout).full : "沒有記錄訓練"));
      if (h.exercise > 0) body.append(wkDayLine("時間", h.exercise + " 分鐘"));
      const list = (label, rows) => {
        if (!rows.length) return;
        const t = document.createElement("div"); t.className = "fieldlabel"; t.textContent = label;
        const ul = document.createElement("ul"); ul.className = "wkday-list";
        rows.forEach(([n, v]) => { const li = document.createElement("li"); li.textContent = n + (v ? "　" + v : ""); ul.appendChild(li); });
        body.append(t, ul);
      };
      list("動作", sets);
      list("其他動作", extra.map((e) => [e.name, e.detail]));
    }
    const mood = [h.energy ? "精神 " + ENERGY[h.energy - 1] : "", h.mood ? "心情 " + MOOD[h.mood - 1] : ""].filter(Boolean).join("・");
    if (mood) body.append(wkDayLine("狀態", mood));
    const sm = document.createElement("p"); sm.className = "fieldlabel"; sm.textContent = "原本的計畫：" + planned.full; body.append(sm);
    $("wkday-planrow").hidden = true; $("wkday-save").hidden = true; $("wkday-edit").hidden = false;
    $("wkday-edit").textContent = any ? "修改" : "去記錄";
  }
  $("wkday").hidden = false; armBack();
  (future ? $("wkday-plan") : $("wkday-edit")).focus();
}
function closeWkDay(keepFocus) {
  if ($("wkday").hidden) return;
  $("wkday").hidden = true;
  const from = wkDayOpen && wkDayOpen.from; wkDayOpen = null;
  if (!keepFocus && from && from.isConnected) from.focus();
}
$("wkday-close").addEventListener("click", () => closeWkDay());
$("wkday").addEventListener("click", (e) => { if (e.target === $("wkday")) closeWkDay(); });
document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !$("wkday").hidden) closeWkDay(); });
$("wkday-edit").addEventListener("click", async () => {
  const d = wkDayOpen && wkDayOpen.d; if (!d) return;
  closeWkDay(true);
  show("body"); wkReturn = "plan"; $("wk-more").open = true;
  await goto(d);
  paintWorkout();
  requestAnimationFrame(() => document.querySelector("#view-day .wk").scrollIntoView({ block: "start" }));
});
$("wkday-save").addEventListener("click", async () => {
  const d = wkDayOpen && wkDayOpen.d; if (!d || trialRefuse()) return;
  const next = weekPlan().slice(); next[parse(d).getDay()] = $("wkday-plan").value;
  await savePlan(cleanWeekPlan(next, wkAll(), DEFAULT_PLAN), "已儲存課表 ✓");
  const done = $("wk-plan-msg").textContent;
  openWkDay(d, document.querySelector('#wk-week [data-d="' + d + '"]')); // renderPlan() redrew the cells
  $("wkday-msg").textContent = done; $("wkday-msg").hidden = false;
});
$("wk-return").addEventListener("click", async () => { wkReturn = null; await goto(ymd(new Date())); show("plan"); });
