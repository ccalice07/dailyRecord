// 健康日誌 — workout plan, sets, progress and AI workout advice.
// Loaded by index.html as a classic script; all files share one global scope.
// ---------- workout plan ----------
const WORKOUTS = {
  A: { name: "肌力 A", full: "肌力 A：上半身＋核心", min: 45, ex: [
    ["伏地挺身", "3×8–12", "跪姿或手撐桌子做斜板"], ["啞鈴划船", "3×10–12／邊", "2–4 kg 啞鈴或裝水寶特瓶"],
    ["啞鈴肩推", "3×10", "坐姿做"], ["滑輪／彈力帶下拉", "3×12", ""], ["平板支撐", "3×20–40 秒", "先從跪姿開始"]] },
  B: { name: "肌力 B", full: "肌力 B：全身", min: 45, ex: [
    ["高腳杯深蹲", "3×10–12", ""], ["臀推", "3×12", ""], ["羅馬尼亞硬舉", "3×10", "用啞鈴"],
    ["啞鈴臥推", "3×10", "躺地上也行"], ["死蟲式", "3×10／邊", ""]] },
  cardio: { name: "輕鬆有氧", full: "輕鬆有氧：快走、騎車、游泳", min: 25, ex: [] },
  stretch: { name: "散步伸展", full: "散步或伸展", min: 20, ex: [] },
  rest: { name: "休息", full: "休息", min: 0, ex: [] },
};
const WK_ORDER = ["A", "B", "cardio", "stretch", "rest"];
const DEFAULT_PLAN = ["rest", "A", "stretch", "B", "rest", "A", "cardio"]; // by getDay(): 日一二三四五六
// The user's own week (目標與設定 → 每週課表, profile.weekPlan), else the default. Unknown entries fall back per day.
const weekPlan = () => { const w = profile && profile.weekPlan; return DEFAULT_PLAN.map((d, i) => (Array.isArray(w) && WORKOUTS[w[i]] ? w[i] : d)); };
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
WK_ORDER.forEach((k) => {
  const b = document.createElement("button"); b.type = "button"; b.textContent = WORKOUTS[k].name; b.dataset.k = k;
  b.addEventListener("click", () => {
    const h = draft.health;
    if (h.workout === k) delete h.workout;
    else {
      h.workout = k;
      if (!(h.exercise > 0) && WORKOUTS[k].min) { h.exercise = WORKOUTS[k].min; $("exercise").value = h.exercise; }
    }
    markDirty(); paintWorkout();
  });
  $("wk-type").appendChild(b);
});
function lastSet(name, before) {
  const keys = days.sortedKeys().slice(0, lowerBound(days.sortedKeys(), before)).reverse();
  for (const k of keys) { const s = (days.get(k).health || {}).sets; if (s && s[name]) return { d: k, v: s[name] }; }
  return null;
}
function paintWorkout() {
  const h = draft.health, k = h.workout;
  [...$("wk-type").children].forEach((b) => b.setAttribute("aria-pressed", b.dataset.k === k ? "true" : "false"));
  const planned = planOn(cur), tip = phaseWorkoutTip(cur);
  $("wk-hint").textContent = "計畫：" + WEEK[parse(cur).getDay()] + "排的是「" + WORKOUTS[planned].full + "」" + (tip ? "。" + tip : "");
  const box = $("wk-sets"); box.innerHTML = "";
  const ex = k ? WORKOUTS[k].ex : [];
  box.hidden = !ex.length;
  ex.forEach(([name, target, note], i) => {
    const row = document.createElement("div"); row.className = "wk-set";
    const info = document.createElement("div");
    const b = document.createElement("b"); b.textContent = name + " " + target;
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
    row.append(info, inp); box.appendChild(row);
  });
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
  const h = draft.health, k = h.workout, box = $("wk-extra");
  box.innerHTML = ""; box.hidden = !k || k === "rest";
  if (box.hidden) return;
  paintNames();
  const lbl = document.createElement("div"); lbl.className = "lbl";
  lbl.textContent = k === "A" || k === "B" ? "其他動作（自訂）" : "做了什麼運動（自訂）";
  box.appendChild(lbl);
  const list = h.extra || [];
  list.forEach((e, i) => {
    const row = document.createElement("div"); row.className = "wk-x";
    const n = document.createElement("input"); n.type = "text"; n.id = "wk-x-name-" + i; n.maxLength = 30; n.value = e.name || "";
    n.placeholder = k === "A" || k === "B" ? "動作，例：二頭彎舉" : "例：飛輪、跳舞、游泳"; n.setAttribute("list", "wk-names"); n.setAttribute("aria-label", "運動名稱");
    const d = document.createElement("input"); d.type = "text"; d.id = "wk-x-det-" + i; d.maxLength = 40; d.value = e.detail || "";
    d.placeholder = k === "A" || k === "B" ? "3kg×12×3" : "30 分"; d.setAttribute("aria-label", "重量、次數或時間");
    const x = document.createElement("button"); x.type = "button"; x.textContent = "×"; x.setAttribute("aria-label", "刪除這個動作");
    const hint = document.createElement("small");
    const paintHint = () => { const l = lastExtra(n.value.trim(), cur); hint.textContent = l ? "上次 " + md(l.d) + "：" + l.v : ""; hint.hidden = !l; };
    n.addEventListener("input", () => { e.name = n.value.trim(); markDirty(); paintHint(); });
    d.addEventListener("input", () => { e.detail = d.value.trim(); markDirty(); });
    x.addEventListener("click", () => undoable("已刪除動作" + (e.name ? "：" + e.name : ""), () => { h.extra.splice(i, 1); paintExtra(); }));
    paintHint();
    row.append(n, d, x, hint); box.appendChild(row);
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
const WK_ADV_PROMPT = "你是台灣的運動教練兼營養師。使用者的運動計畫目標是增加骨骼肌、加強上半身，每週 3 次肌力訓練（A：上半身＋核心；B：全身）加 2 次輕鬆活動，有氧不要過量。" +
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
    workouts.push({ date: d, workout: hh.workout && WORKOUTS[hh.workout] ? WORKOUTS[hh.workout].full : undefined, minutes: hh.exercise,
      sets: hh.sets && Object.keys(hh.sets).length ? hh.sets : undefined, extra: extra.length ? extra : undefined, energy_1to5: hh.energy });
  }
  const weekCounts = [];
  for (let w = 3; w >= 0; w--) {
    const start = shift(mondayOf(today), -7 * w); let n = 0;
    for (let i = 0; i < 7; i++) { const wk = ((days.get(shift(start, i)) || {}).health || {}).workout; if (wk === "A" || wk === "B") n++; }
    weekCounts.push({ week_of: start, strength_sessions: n, active_days: activeDaysOfWeek(days, start), goal_days: weeklyGoal() });
  }
  const ci = cycleOn() ? cycleInfo(today) : null;
  return {
    date: today, goal: INTRO_GOALS[profile.goalType], age_range: profile.ageBand, weekly_goal_days: weeklyGoal(),
    today: { sleep_hours: m != null ? +(m / 60).toFixed(1) : undefined, sleep_quality_1to5: s.quality, nap_min: s.nap || undefined,
      energy_1to5: h.energy, mood_1to5: h.mood, symptoms: (h.symptoms || []).length ? h.symptoms : undefined,
      period_flow: t.period && t.period.flow > 0 ? FLOW[t.period.flow] : undefined, period_pain: t.period && t.period.pain > 0 ? PAIN[t.period.pain] : undefined,
      logged_workout: h.workout && WORKOUTS[h.workout] ? WORKOUTS[h.workout].full : undefined },
    plan_today: WORKOUTS[planOn(today)].full,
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
  const wk = $("wk-week"); wk.innerHTML = "";
  let strength = 0, active = 0;
  for (let i = 0; i < 7; i++) {
    const d = shift(monday, i), dow = parse(d).getDay(), plan = WORKOUTS[planOn(d)];
    const r = days.get(d), h = (r && r.health) || {};
    const did = h.workout && h.workout !== "rest" ? WORKOUTS[h.workout] : (h.exercise > 0 ? { name: "運動" } : null);
    if (h.workout === "A" || h.workout === "B") strength++;
    if (did) active++;
    const c = document.createElement("div"); c.className = "wk-day" + (d === today ? " today" : "") + (did ? " done" : "");
    const a = document.createElement("span"); a.className = "d"; a.textContent = WEEK[dow].slice(1);
    const p = document.createElement("span"); p.className = "p"; p.textContent = plan.name.replace("肌力 ", "");
    const m = document.createElement("span"); m.className = "m"; m.textContent = did ? "✓" : (d < today && planOn(d) !== "rest" ? "·" : "");
    c.title = did ? "完成：" + did.name : "計畫：" + plan.full;
    c.append(a, p, m); wk.appendChild(c);
  }
  const wg = weeklyGoal();
  $("wk-count").textContent = "本週已完成 " + strength + "／3 次肌力訓練，運動 " + active + "／" + wg + " 天" + (active >= wg ? "，達成每週目標 🎉" : "，還差 " + (wg - active) + " 天") + "。";
  const tip = phaseWorkoutTip(today);
  $("wk-today").textContent = "今天：" + WORKOUTS[planOn(today)].full + (tip ? "。" + tip : "");
  const plans = $("wk-plans");
  if (!plans.childElementCount) {
    ["A", "B"].forEach((k) => {
      const h = document.createElement("h3"); h.textContent = WORKOUTS[k].full;
      const tb = document.createElement("table"); tb.className = "wk-table";
      WORKOUTS[k].ex.forEach(([name, target, note]) => {
        const tr = document.createElement("tr");
        const a = document.createElement("td"); a.textContent = name;
        if (note) { const s = document.createElement("small"); s.textContent = "（" + note + "）"; a.appendChild(s); }
        const b = document.createElement("td"); b.textContent = target;
        tr.append(a, b); tb.appendChild(tr);
      });
      plans.append(h, tb);
    });
  }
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
    elt("select", { id: "wk-plan-" + dow }, WK_ORDER.map((k) => elt("option", { value: k, selected: plan[dow] === k }, WORKOUTS[k].name))))));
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
  const next = DEFAULT_PLAN.map((d, dow) => { const v = $("wk-plan-" + dow).value; return WORKOUTS[v] ? v : d; });
  const strength = next.filter((k) => k === "A" || k === "B").length;
  savePlan(next, "已儲存課表 ✓" + (strength > 4 ? "（肌力訓練超過 4 天，記得安排休息讓肌肉恢復）" : strength === 0 ? "（沒有肌力訓練日，想增肌可以排 2–3 天）" : ""));
});
$("wk-plan-reset").addEventListener("click", () => savePlan(null, "已恢復預設課表"));
