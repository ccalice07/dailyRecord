// 健康日誌 — cycle, workout plan and advice, InBody, weekly report, profile, weight.
// Loaded by index.html as a classic script; all files share one global scope.
// ---------- menstrual cycle ----------
const FLOW = ["無", "點狀", "少量", "中量", "大量"], PAIN = ["無", "輕微", "中等", "嚴重"];
const diffDays = (a, b) => Math.round((parse(b) - parse(a)) / 86400000);
const md = (s) => Number(s.slice(5, 7)) + "/" + Number(s.slice(8));
function periodChips(el, labels, key) {
  labels.forEach((t, i) => {
    const b = document.createElement("button"); b.type = "button"; b.textContent = t;
    b.addEventListener("click", () => {
      if (draft.period[key] === i) delete draft.period[key]; else draft.period[key] = i;
      markDirty(); paintPeriod();
    });
    el.appendChild(b);
  });
}
periodChips($("p-flow"), FLOW, "flow");
periodChips($("p-pain"), PAIN, "pain");
function paintPeriod() {
  [["p-flow", "flow"], ["p-pain", "pain"]].forEach(([id, key]) =>
    [...$(id).children].forEach((b, i) => b.setAttribute("aria-pressed", draft.period && draft.period[key] === i ? "true" : "false")));
  paintCycleLine();
}
// A period start is a day with flow >= 少量 and no such day in the previous 10 days.
function cycleInfo(asOf) {
  const heavy = [...days.keys()].filter((k) => k <= asOf && (days.get(k).period || {}).flow >= 2).sort();
  const set = new Set(heavy);
  const starts = heavy.filter((k) => { for (let i = 1; i <= 10; i++) if (set.has(shift(k, -i))) return false; return true; });
  if (!starts.length) return null;
  const lens = starts.map((s) => { let n = 0, d = s; while (((days.get(d) || {}).period || {}).flow >= 1 && n < 15) { n++; d = shift(d, 1); } return n; });
  const gaps = []; for (let i = 1; i < starts.length; i++) { const g = diffDays(starts[i - 1], starts[i]); if (g >= 21 && g <= 45) gaps.push(g); }
  const avg = (a) => Math.round(a.reduce((x, y) => x + y, 0) / a.length);
  const rg = gaps.slice(-6), rl = lens.slice(-6).filter((n) => n >= 2 && n <= 10);
  const cycleLen = rg.length ? avg(rg) : 28, periodLen = rl.length ? avg(rl) : 5;
  const last = starts[starts.length - 1], day = diffDays(last, asOf) + 1, ovu = cycleLen - 14;
  const bleeding = ((days.get(asOf) || {}).period || {}).flow >= 2;
  const phase = day <= periodLen || bleeding ? "月經期" : day < ovu - 1 ? "濾泡期" : day <= ovu + 1 ? "排卵期" : day <= cycleLen ? "黃體期" : "延遲";
  const next = shift(last, cycleLen);
  return { starts, lens, gaps: rg, cycleLen, periodLen, day, phase, next, untilNext: diffDays(asOf, next), measured: rg.length > 0 };
}
function cycleText(ci) {
  if (!ci) return "記錄「少量」以上的出血量後，會自動計算週期並預測下次來潮。";
  let s = "週期第 " + ci.day + " 天 · " + ci.phase;
  if (ci.phase === "延遲") s += " · 比預計晚 " + (-ci.untilNext) + " 天";
  else if (ci.phase !== "月經期") s += " · 預計 " + md(ci.next) + " 來（還有 " + ci.untilNext + " 天）";
  if (!ci.measured) s += "（記錄滿兩次週期前，先以 28 天估算）";
  return s;
}
function paintCycleLine() { $("cycle-line").textContent = cycleText(cycleInfo(cur)); }
const PHASE_TIPS = {
  "月經期": { hormone: "雌激素和黃體素都在低點，容易疲倦、怕冷，經血也會帶走鐵質。", tips: [
    ["飲食", "多吃含鐵食物（紅肉、豬肝、深綠色蔬菜、豆類），搭配芭樂、柑橘等維生素 C 幫助吸收；少吃冰冷和太鹹的食物。"],
    ["睡眠", "比平常早 30 分鐘上床，睡前用熱水袋或泡腳讓腹部保暖，有助放鬆和減輕經痛。"],
    ["運動", "以散步、伸展、瑜伽等輕度活動為主，經痛時做骨盆伸展，不必勉強高強度訓練。"]] },
  "濾泡期": { hormone: "雌激素逐漸上升，通常精神、體力和心情都比較好，身體對血糖的調節也較佳。", tips: [
    ["飲食", "規律吃足蛋白質（蛋、魚、豆腐）和蔬菜，是調整飲食、控制體重比較容易的時期。"],
    ["睡眠", "睡眠品質通常較好，固定起床時間，把作息調整回來。"],
    ["運動", "體力最好的階段，適合安排肌力訓練、間歇運動等較高強度的運動。"]] },
  "排卵期": { hormone: "雌激素到達高峰後排卵，體溫會略微上升，有些人會有輕微下腹悶痛。", tips: [
    ["飲食", "多喝水、吃足纖維（全穀、蔬果），少吃加工和高鈉食物，減少水腫。"],
    ["睡眠", "體溫上升可能比較難入睡，房間保持涼爽，睡前少滑手機。"],
    ["運動", "體力仍然不錯，可維持中高強度運動，記得充分暖身。"]] },
  "黃體期": { hormone: "黃體素上升，經前雌激素和黃體素一起下降，容易嘴饞、水腫、情緒起伏、睡得較淺。", tips: [
    ["飲食", "嘴饞時選複合碳水（地瓜、燕麥、糙米）和含鎂食物（堅果、深綠色蔬菜、香蕉），減少甜食、咖啡因和高鈉食物。"],
    ["睡眠", "固定就寢時間，下午以後避免咖啡和茶；睡前做放鬆呼吸或伸展幫助入睡。"],
    ["運動", "改成中低強度的有氧、皮拉提斯或散步，有助穩定情緒、減輕經前不適。"]] },
  "延遲": { hormone: "這次比預估晚來。壓力、睡眠不足、體重明顯變化或作息改變都可能讓週期延後。", tips: [
    ["飲食", "三餐規律、吃足熱量和蛋白質，避免過度節食。"],
    ["睡眠", "盡量睡足 7 小時、減少熬夜，壓力大時安排放鬆時間。"],
    ["提醒", "偶爾延遲幾天很常見；晚超過一週、有懷孕可能，或連續幾個月都不規則，建議就醫檢查。"]] },
};
function renderCycle() {
  const off = !cycleOn();
  $("period-card").hidden = off; $("cycle-card").hidden = off;
  if (off) return;
  const ci = cycleInfo(ymd(new Date())), body = $("cy-body"); body.innerHTML = "";
  renderPastList(ci);
  if (!ci) {
    $("cy-day").textContent = "—"; $("cy-phase").textContent = "週期第幾天";
    $("cy-next").textContent = "—"; $("cy-avg").textContent = "—";
    const p = document.createElement("p"); p.className = "empty";
    p.textContent = "在上面的經期卡片選出血量（少量以上），這裡會顯示你目前在週期的哪個階段，以及適合這個階段的飲食、睡眠和運動建議。";
    body.appendChild(p); return;
  }
  $("cy-day").textContent = ci.day; $("cy-phase").textContent = "週期第幾天 · " + ci.phase;
  $("cy-next").textContent = md(ci.next);
  $("cy-next-l").textContent = ci.untilNext >= 0 ? "預計下次（還有 " + ci.untilNext + " 天）" : "預計日已過 " + (-ci.untilNext) + " 天";
  $("cy-avg").textContent = ci.cycleLen; $("cy-avg-l").textContent = ci.measured ? "平均週期 · 經期約 " + ci.periodLen + " 天" : "暫以 28 天估算";
  const t = PHASE_TIPS[ci.phase];
  const h = document.createElement("p"); h.className = "hormone"; h.textContent = ci.phase + "：" + t.hormone; body.appendChild(h);
  t.tips.forEach(([k, v]) => { const d = document.createElement("div"); d.className = "tip"; const b = document.createElement("b"); b.textContent = k; const s = document.createElement("span"); s.textContent = v; d.append(b, s); body.appendChild(d); });
}

// ---------- past periods (bulk entry) ----------
const recEmpty = (r) => isEmpty({ sleep: r.sleep || {}, meals: r.meals || [], water: r.water, period: r.period, health: { symptoms: [], ...(r.health || {}) } });
async function writeDay(d, rec) {
  if (recEmpty(rec)) { if (mode === "db") await col.doc(d).delete(); days.delete(d); }
  else {
    rec.date = d; rec.updatedAt = new Date().toISOString();
    if (mode === "db") await col.doc(d).set(rec);
    days.set(d, rec);
  }
  if (mode !== "db") saveLocal();
}
function renderPastList(ci) {
  const list = $("pp-list"); list.innerHTML = "";
  const range = $("pp-range"); range.hidden = true;
  if (!ci) { const p = document.createElement("p"); p.className = "empty"; p.textContent = "還沒有經期紀錄。"; list.appendChild(p); return; }
  const all = [];
  for (let i = 1; i < ci.starts.length; i++) all.push(diffDays(ci.starts[i - 1], ci.starts[i]));
  const valid = all.filter((g) => g >= 21 && g <= 45).slice(-6);
  if (valid.length >= 2) {
    const lo = Math.min(...valid), hi = Math.max(...valid);
    range.hidden = false;
    range.textContent = "最近 " + valid.length + " 次週期 " + lo + "–" + hi + " 天" + (hi - lo > 7 ? "，變動較大（相差超過 7 天）" : "，算是規律");
  }
  ci.starts.map((s, i) => ({ s, i })).reverse().slice(0, 12).forEach(({ s, i }) => {
    const row = document.createElement("div"); row.className = "pp-item";
    const t = document.createElement("span");
    t.textContent = s.slice(0, 4) + "/" + md(s) + " 起 · " + ci.lens[i] + " 天" + (i > 0 ? " · 距上次 " + all[i - 1] + " 天" : "");
    const x = document.createElement("button"); x.type = "button"; x.textContent = "刪除";
    x.addEventListener("click", async () => {
      if (!x.classList.contains("confirm")) { x.classList.add("confirm"); x.textContent = "確定刪除？"; return; }
      if (dirty && !(await flushSave())) { ppMsg("每日紀錄存不起來，請稍後再試"); return; }
      x.disabled = true;
      try {
        let d = s, n = 0;
        while (((days.get(d) || {}).period || {}).flow >= 1 && n < 15) { const rec = clone(days.get(d)); delete rec.period; await writeDay(d, rec); d = shift(d, 1); n++; }
        ppMsg("已刪除 " + md(s) + " 開始的經期"); renderHistory(); loadDraft();
      } catch (e) { ppMsg("刪除失敗，請檢查網路後再試一次"); x.disabled = false; }
    });
    row.append(t, x); list.appendChild(row);
  });
}
function ppMsg(t) { const m = $("pp-msg"); m.hidden = false; m.textContent = t; $("pp-form").hidden = false; }
$("pp-toggle").addEventListener("click", () => {
  const f = $("pp-form"); f.hidden = !f.hidden;
  $("pp-start").max = ymd(new Date());
});
$("pp-add").addEventListener("click", async () => {
  const today = ymd(new Date()), s = $("pp-start").value, n = Math.round(Number($("pp-len").value)), f = Number($("pp-flow").value);
  if (!s) { ppMsg("請先選開始日期"); return; }
  if (s > today) { ppMsg("開始日期不能是未來的日子"); return; }
  if (!(n >= 1 && n <= 10)) { ppMsg("持續天數請填 1 到 10 天"); return; }
  if (dirty && !(await flushSave())) { ppMsg("每日紀錄存不起來，請稍後再試"); return; }
  const btn = $("pp-add"); btn.disabled = true;
  try {
    let count = 0;
    for (let i = 0; i < n; i++) {
      const d = shift(s, i); if (d > today) break;
      const rec = clone(days.get(d));
      // last day of a longer period tapers to 少量
      rec.period = { ...(rec.period || {}), flow: n > 2 && i === n - 1 ? Math.min(f, 2) : f };
      await writeDay(d, rec); count++;
    }
    ppMsg("已加入 " + s.slice(0, 4) + "/" + md(s) + " 起 " + count + " 天的經期，可以繼續輸入下一筆");
    $("pp-start").value = "";
    renderHistory(); loadDraft();
  } catch (e) { ppMsg(e && e.code === "quota_exceeded" ? "儲存空間已滿，請刪除一些舊紀錄" : "加入失敗，請檢查網路後再試一次"); }
  finally { btn.disabled = false; }
});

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
const WEEK_PLAN = ["rest", "A", "stretch", "B", "rest", "A", "cardio"]; // by getDay(): 日一二三四五六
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
  const keys = [...days.keys()].filter((k) => k < before).sort().reverse();
  for (const k of keys) { const s = (days.get(k).health || {}).sets; if (s && s[name]) return { d: k, v: s[name] }; }
  return null;
}
function paintWorkout() {
  const h = draft.health, k = h.workout;
  [...$("wk-type").children].forEach((b) => b.setAttribute("aria-pressed", b.dataset.k === k ? "true" : "false"));
  const planned = WEEK_PLAN[parse(cur).getDay()], tip = phaseWorkoutTip(cur);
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
  const keys = [...days.keys()].filter((k) => k < before).sort().reverse();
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
    x.addEventListener("click", () => { h.extra.splice(i, 1); markDirty(); paintExtra(); });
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
    const start = shift(today, -((parse(today).getDay() + 6) % 7) - 7 * w); let n = 0;
    for (let i = 0; i < 7; i++) { const wk = ((days.get(shift(start, i)) || {}).health || {}).workout; if (wk === "A" || wk === "B") n++; }
    weekCounts.push({ week_of: start, strength_sessions: n });
  }
  const ci = cycleOn() ? cycleInfo(today) : null;
  return {
    date: today,
    today: { sleep_hours: m != null ? +(m / 60).toFixed(1) : undefined, sleep_quality_1to5: s.quality, nap_min: s.nap || undefined,
      energy_1to5: h.energy, mood_1to5: h.mood, symptoms: (h.symptoms || []).length ? h.symptoms : undefined,
      period_flow: t.period && t.period.flow > 0 ? FLOW[t.period.flow] : undefined, period_pain: t.period && t.period.pain > 0 ? PAIN[t.period.pain] : undefined,
      logged_workout: h.workout && WORKOUTS[h.workout] ? WORKOUTS[h.workout].full : undefined },
    plan_today: WORKOUTS[WEEK_PLAN[parse(today).getDay()]].full,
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
  if (!sample) { msg.textContent = "目前無法使用 Claude（需要在 claude.ai 登入並允許），請稍後再試"; return; }
  const data = workoutData();
  wkAdvBusy = true; $("wk-adv-btn").disabled = true;
  msg.textContent = data.workouts.length ? "Claude 正在看你最近 " + data.workouts.length + " 筆運動紀錄…" : "還沒有運動紀錄，Claude 會依今天的狀態給你開始的建議…";
  try {
    const r = await sample.json(WK_ADV_PROMPT + JSON.stringify(data), { cache: false });
    const clean = (a) => (Array.isArray(a) ? a : []).slice(0, 4).map((t) => String(t).slice(0, 220));
    const next = { summary: String(r.summary || "").slice(0, 300), today: String(r.today || "").slice(0, 400), progress: clean(r.progress),
      adjust: clean(r.adjust), recovery: clean(r.recovery), caution: String(r.caution || "").slice(0, 300),
      createdAt: new Date().toISOString(), sessions: data.workouts.length };
    wkAdvice = next; renderWkAdvice(); msg.hidden = true;
    try { await setMeta("workoutAdvice", next); } catch (e) {}
  } catch (e) {
    const c = e && e.code;
    msg.textContent = c === "not_granted" ? "未允許使用 Claude，無法產生建議" : c === "rate_limited" ? "目前使用量已達上限，請稍後再試" : "產生失敗，請檢查網路後再試一次";
  } finally { wkAdvBusy = false; $("wk-adv-btn").disabled = false; }
});
function renderPlan() {
  const today = ymd(new Date()), t = parse(today);
  const monday = shift(today, -((t.getDay() + 6) % 7));
  const wk = $("wk-week"); wk.innerHTML = "";
  let strength = 0, active = 0;
  for (let i = 0; i < 7; i++) {
    const d = shift(monday, i), dow = parse(d).getDay(), plan = WORKOUTS[WEEK_PLAN[dow]];
    const r = days.get(d), h = (r && r.health) || {};
    const did = h.workout && h.workout !== "rest" ? WORKOUTS[h.workout] : (h.exercise > 0 ? { name: "運動" } : null);
    if (h.workout === "A" || h.workout === "B") strength++;
    if (did) active++;
    const c = document.createElement("div"); c.className = "wk-day" + (d === today ? " today" : "") + (did ? " done" : "");
    const a = document.createElement("span"); a.className = "d"; a.textContent = WEEK[dow].slice(1);
    const p = document.createElement("span"); p.className = "p"; p.textContent = plan.name.replace("肌力 ", "");
    const m = document.createElement("span"); m.className = "m"; m.textContent = did ? "✓" : (d < today && WEEK_PLAN[dow] !== "rest" ? "·" : "");
    c.title = did ? "完成：" + did.name : "計畫：" + plan.full;
    c.append(a, p, m); wk.appendChild(c);
  }
  $("wk-count").textContent = "本週已完成 " + strength + "／3 次肌力訓練，活動 " + active + " 天。";
  const tip = phaseWorkoutTip(today);
  $("wk-today").textContent = "今天：" + WORKOUTS[WEEK_PLAN[t.getDay()]].full + (tip ? "。" + tip : "");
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

// ---------- InBody ----------
let inbody = [];
const IB_FIELDS = [ // key, label, unit, decimals, which direction is good (+1 up good, -1 down good, 0 neutral)
  ["weight", "體重", "kg", 1, 0], ["smm", "骨骼肌", "kg", 1, 1], ["fatMass", "體脂肪", "kg", 1, -1],
  ["pbf", "體脂率", "%", 1, -1], ["visceral", "內臟脂肪", "級", 0, -1], ["bmr", "基礎代謝", "kcal", 0, 1],
  ["score", "InBody 分數", "分", 0, 1], ["bmi", "BMI", "", 1, 0], ["whr", "腰臀比", "", 2, -1],
];
const ibSorted = () => inbody.slice().sort((a, b) => a.date.localeCompare(b.date));
function renderInbody() {
  const list = ibSorted(), last = list[list.length - 1], prev = list[list.length - 2];
  const grid = $("ib-latest"); grid.innerHTML = "";
  $("ib-when").textContent = last ? "最新：" + last.date.replace(/-/g, "/") + (prev ? "，和 " + prev.date.replace(/-/g, "/") + " 比較" : "") : "";
  if (!last) {
    const p = document.createElement("p"); p.className = "empty"; p.style.gridColumn = "1 / -1";
    p.textContent = "還沒有 InBody 紀錄。按「新增 InBody 量測」輸入數值，或拍下報告讓 Claude 幫你讀。";
    grid.appendChild(p);
  } else {
    IB_FIELDS.forEach(([k, label, unit, dec, dir]) => {
      if (last[k] == null) return;
      const c = document.createElement("div"); c.className = "ib-cell";
      const n = document.createElement("span"); n.className = "num"; n.textContent = Number(last[k]).toFixed(dec);
      const l = document.createElement("span"); l.className = "lbl"; l.textContent = label + (unit ? "（" + unit + "）" : "");
      c.append(n, l);
      if (prev && prev[k] != null) {
        const d = last[k] - prev[k], ch = document.createElement("span"); ch.className = "chg";
        const r = Math.abs(d) < Math.pow(10, -dec) / 2 ? 0 : d;
        ch.textContent = r === 0 ? "持平" : (r > 0 ? "+" : "−") + Math.abs(r).toFixed(dec);
        if (r !== 0 && dir) ch.classList.add(r * dir > 0 ? "good" : "bad");
        c.appendChild(ch);
      }
      grid.appendChild(c);
    });
  }
  // chart: weight / muscle / fat over measurements
  const box = $("ib-chart"); box.innerHTML = "";
  if (list.length >= 2) {
    const series = [["weight", "體重", "--ink"], ["smm", "骨骼肌", "--body"], ["fatMass", "體脂肪", "--meal"]]
      .filter(([k]) => list.some((e) => e[k] != null));
    const vals = []; series.forEach(([k]) => list.forEach((e) => { if (e[k] != null) vals.push(e[k]); }));
    const lo = Math.floor(Math.min(...vals) - 2), hi = Math.ceil(Math.max(...vals) + 2);
    const W = 340, H = 180, L = 30, R = 10, T = 10, B = 24;
    const cs = getComputedStyle(document.documentElement), c = (v) => cs.getPropertyValue(v).trim();
    const t0 = parse(list[0].date), span = Math.max(1, parse(list[list.length - 1].date) - t0);
    const x = (d) => L + (W - L - R) * ((parse(d) - t0) / span), y = (v) => T + (H - T - B) * (1 - (v - lo) / (hi - lo));
    const svg = svgEl("svg", { viewBox: `0 0 ${W} ${H}`, role: "img", "aria-label": "InBody 體重、骨骼肌、體脂肪變化圖" });
    const step = Math.max(5, Math.ceil((hi - lo) / 4 / 5) * 5);
    for (let v = Math.ceil(lo / step) * step; v <= hi; v += step) {
      svg.appendChild(svgEl("line", { x1: L, x2: W - R, y1: y(v), y2: y(v), stroke: c("--line"), "stroke-width": 1 }));
      const t = svgEl("text", { x: L - 6, y: y(v) + 4, "text-anchor": "end", "font-size": 10, fill: c("--muted") }); t.textContent = v; svg.appendChild(t);
    }
    list.forEach((e) => { const t = svgEl("text", { x: x(e.date), y: H - 8, "text-anchor": "middle", "font-size": 9, fill: c("--muted") }); t.textContent = md(e.date); svg.appendChild(t); });
    series.forEach(([k, , col]) => {
      const pts = list.filter((e) => e[k] != null);
      if (pts.length > 1) svg.appendChild(svgEl("polyline", { points: pts.map((e) => x(e.date) + "," + y(e[k])).join(" "), fill: "none", stroke: c(col), "stroke-width": 2, "stroke-linejoin": "round" }));
      pts.forEach((e) => svg.appendChild(svgEl("circle", { cx: x(e.date), cy: y(e[k]), r: 3, fill: c(col) })));
    });
    box.appendChild(svg);
    const lg = document.createElement("div"); lg.className = "ib-legend";
    series.forEach(([, label, col]) => { const s = document.createElement("span"); const i = document.createElement("i"); i.style.background = c(col); s.append(i, document.createTextNode(label + "（kg）")); lg.appendChild(s); });
    box.appendChild(lg);
  }
  // list
  const ul = $("ib-list"); ul.innerHTML = "";
  if (!list.length) { const p = document.createElement("p"); p.className = "empty"; p.textContent = "尚無量測。"; ul.appendChild(p); return; }
  list.slice().reverse().forEach((e) => {
    const row = document.createElement("div"); row.className = "pp-item";
    const t = document.createElement("span");
    t.textContent = e.date.replace(/-/g, "/") + " · " + [
      e.weight != null ? e.weight + " kg" : "", e.smm != null ? "肌 " + e.smm : "", e.pbf != null ? "脂 " + e.pbf + "%" : "",
      e.visceral != null ? "內臟 " + e.visceral : "", e.score != null ? e.score + " 分" : "", e.note || ""].filter(Boolean).join(" · ");
    const x = document.createElement("button"); x.type = "button"; x.textContent = "刪除";
    x.addEventListener("click", async () => {
      if (!x.classList.contains("confirm")) { x.classList.add("confirm"); x.textContent = "確定刪除？"; return; }
      x.disabled = true;
      const next = inbody.filter((q) => q !== e);
      try { await setMeta("inbody", { entries: next }); inbody = next; renderInbody(); renderWeight(); paintLastWeight(); }
      catch (err) { x.disabled = false; ibMsg("刪除失敗，請檢查網路後再試一次"); }
    });
    row.append(t, x); ul.appendChild(row);
  });
}
function ibMsg(t) { const m = $("ib-msg"); m.hidden = false; m.textContent = t; }
$("ib-toggle").addEventListener("click", () => {
  const f = $("ib-form"); f.hidden = !f.hidden;
  if (!$("ib-date").value) $("ib-date").value = ymd(new Date());
  $("ib-date").max = ymd(new Date());
});
function ibFill(r) {
  if (r.date && /^\d{4}-\d{2}-\d{2}$/.test(r.date)) $("ib-date").value = r.date;
  IB_FIELDS.forEach(([k]) => { const v = Number(r[k]); if (r[k] != null && r[k] !== "" && isFinite(v) && v > 0) $("ib-" + k).value = v; });
}
$("ib-add").addEventListener("click", async () => {
  const date = $("ib-date").value;
  if (!date) { ibMsg("請選量測日期"); return; }
  const e = { date };
  IB_FIELDS.forEach(([k]) => { const v = $("ib-" + k).value; if (v !== "" && isFinite(Number(v)) && Number(v) > 0) e[k] = Number(v); });
  const note = $("ib-note").value.trim(); if (note) e.note = note;
  if (Object.keys(e).length < 2) { ibMsg("至少填一項數值"); return; }
  const next = inbody.filter((q) => q.date !== date).concat([e]);
  const btn = $("ib-add"); btn.disabled = true;
  try {
    await setMeta("inbody", { entries: next }); inbody = next;
    IB_FIELDS.forEach(([k]) => { $("ib-" + k).value = ""; }); $("ib-note").value = ""; $("ib-photo-msg").hidden = true;
    ibMsg("已加入 " + date.replace(/-/g, "/") + " 的量測" + (inbody.length > 1 ? "" : "，再新增一次就能看到變化"));
    renderInbody(); renderWeight(); paintLastWeight();
  } catch (err) { ibMsg("加入失敗，請檢查網路後再試一次"); }
  finally { btn.disabled = false; }
});
const IB_PROMPT = "這是一張 InBody 身體組成分析報告。請讀出報告上的數值，只回 JSON，不要其他文字，找不到的欄位給 null：" +
  "{\"is_inbody\":true,\"date\":\"YYYY-MM-DD（報告上的量測日期）\",\"weight\":體重kg,\"smm\":骨骼肌重kg,\"fatMass\":體脂肪重kg,\"pbf\":體脂率%," +
  "\"visceral\":內臟脂肪等級,\"bmr\":基礎代謝率kcal,\"score\":InBody分數,\"bmi\":BMI,\"whr\":腰臀比}。如果不是 InBody 或身體組成報告，回 {\"is_inbody\":false}。";
$("ib-photo").addEventListener("change", async () => {
  const file = $("ib-photo").files && $("ib-photo").files[0]; $("ib-photo").value = "";
  if (!file || !sample) return;
  const m = $("ib-photo-msg"); m.hidden = false; m.textContent = "Claude 正在讀報告…";
  try {
    let blob; try { blob = await shrink(file); } catch (e) { blob = file; }
    const r = await sample.json(IB_PROMPT, { images: [blob] });
    if (!r || r.is_inbody === false) { m.textContent = "這張照片看起來不是 InBody 報告，換一張再試，或直接手動輸入"; return; }
    ibFill(r); m.textContent = "已填入讀到的數值，請核對一下，沒問題再按「加入這次量測」";
  } catch (e) {
    const c = e && e.code;
    m.textContent = c === "not_granted" ? "未允許傳送照片給 Claude，可以手動輸入" : c === "rate_limited" ? "目前使用量已達上限，請稍後再試" : "讀取失敗，請換一張清楚的照片或手動輸入";
  }
});

// ---------- weekly report ----------
let reports = { weeks: {} };
const mondayOf = (d) => shift(d, -((parse(d).getDay() + 6) % 7));
let rpWeek = mondayOf(ymd(new Date()));
const avgOf = (a) => a.length ? a.reduce((x, y) => x + y, 0) / a.length : null;
function weekStats(mon) {
  const ds = [...Array(7)].map((_, i) => shift(mon, i)), recs = ds.map((d) => days.get(d)).filter(Boolean);
  const sl = recs.map((r) => sleepMin(r.sleep)).filter((m) => m != null);
  const q = recs.map((r) => (r.sleep || {}).quality).filter((v) => v > 0);
  const nuts = recs.map((r) => sumNut(r.meals)).filter(Boolean);
  const wat = recs.map((r) => r.water || 0).filter((v) => v > 0);
  const goal = waterGoal();
  const sym = {}; recs.forEach((r) => ((r.health || {}).symptoms || []).forEach((s) => { sym[s] = (sym[s] || 0) + 1; }));
  const topSym = Object.entries(sym).sort((a, b) => b[1] - a[1])[0];
  const ws = weights().filter((x) => x.d >= mon && x.d <= ds[6]);
  const hv = (k) => recs.map((r) => (r.health || {})[k]).filter((v) => v > 0);
  return {
    logged: recs.length,
    sleepH: sl.length ? avgOf(sl) / 60 : null, sleepQ: avgOf(q), nap: recs.reduce((a, r) => a + ((r.sleep || {}).nap || 0), 0) || null,
    sleep7: sl.length ? sl.filter((m) => m >= sleepGoal() * 60).length : null,
    kcal: nuts.length ? avgOf(nuts.map((n) => n.kcal)) : null, protein: nuts.length ? avgOf(nuts.map((n) => n.protein)) : null,
    water: wat.length ? avgOf(wat) : null, waterMet: wat.length ? wat.filter((v) => v >= goal).length : null,
    strength: recs.filter((r) => ["A", "B"].includes((r.health || {}).workout)).length,
    exMin: recs.reduce((a, r) => a + ((r.health || {}).exercise || 0), 0),
    mood: avgOf(hv("mood")), energy: avgOf(hv("energy")),
    topSym: topSym ? topSym[0] + "（" + topSym[1] + " 天）" : null,
    wDelta: ws.length >= 2 ? ws[ws.length - 1].w - ws[0].w : null, wLast: ws.length ? ws[ws.length - 1].w : null,
    period: recs.filter((r) => (r.period || {}).flow >= 1).length || null,
  };
}
// [group, label, key, decimals, unit, better: 1 higher / -1 lower / 0 neutral]
const RP_ROWS = [
  ["睡眠", "平均睡眠", "sleepH", 1, " 小時", 1], ["睡眠", "睡眠達標", "sleep7", 0, " 晚", 1], ["睡眠", "平均品質", "sleepQ", 1, "／5", 1], ["睡眠", "小睡合計", "nap", 0, " 分", 0],
  ["飲食", "平均熱量", "kcal", 0, " 大卡", 0], ["飲食", "平均蛋白質", "protein", 0, " g", 1], ["飲食", "平均喝水", "water", 1, " 杯", 1], ["飲食", "喝水達標", "waterMet", 0, " 天", 1],
  ["運動", "肌力訓練", "strength", 0, " 次", 1], ["運動", "運動總時間", "exMin", 0, " 分", 1],
  ["身心", "平均心情", "mood", 1, "／5", 1], ["身心", "平均精神", "energy", 1, "／5", 1], ["身心", "最常見症狀", "topSym", -1, "", 0],
  ["身體", "體重", "wLast", 1, " kg", 0], ["身體", "本週體重變化", "wDelta", 1, " kg", 0], ["身體", "經期天數", "period", 0, " 天", 0],
];
function renderReport() {
  const thisMon = mondayOf(ymd(new Date())), end = shift(rpWeek, 6);
  $("rp-title").textContent = (rpWeek === thisMon ? "本週 " : "") + md(rpWeek) + "－" + md(end);
  $("rp-next").disabled = rpWeek >= thisMon;
  const s = weekStats(rpWeek), p = weekStats(shift(rpWeek, -7));
  $("rp-cover").textContent = "記錄了 " + s.logged + "／7 天" + (p.logged ? "，右欄是和上一週相比" : "");
  const box = $("rp-table"); box.innerHTML = "";
  let group = "";
  RP_ROWS.filter((r) => r[2] !== "period" || cycleOn()).forEach(([g, label, k, dec, unit, better]) => {
    const v = s[k]; if (v == null || (v === 0 && !["strength", "exMin"].includes(k))) return;
    if (k === "exMin" && v === 0 && s.strength === 0) return;
    if (g !== group) { const h = document.createElement("div"); h.className = "rp-group"; h.textContent = g; box.appendChild(h); group = g; }
    const row = document.createElement("div"); row.className = "rp-row";
    const a = document.createElement("span"); a.textContent = label;
    const b = document.createElement("span"); b.className = "v";
    b.textContent = dec < 0 ? v : (k === "wDelta" && v > 0 ? "+" : "") + Number(v).toFixed(dec) + unit;
    const c = document.createElement("span"); c.className = "c";
    const pv = p[k];
    if (dec >= 0 && pv != null && k !== "wDelta") {
      const d = v - pv, r = Math.abs(d) < Math.pow(10, -dec) / 2 ? 0 : d;
      c.textContent = r === 0 ? "持平" : (r > 0 ? "↑" : "↓") + Math.abs(r).toFixed(dec);
      if (r !== 0 && better) c.classList.add(r * better > 0 ? "good" : "bad");
    }
    row.append(a, b, c); box.appendChild(row);
  });
  if (!s.logged) { const e = document.createElement("p"); e.className = "empty"; e.textContent = "這週還沒有紀錄。"; box.appendChild(e); }
  // saved Claude summary for this week
  const ai = $("rp-ai"), saved = reports.weeks[rpWeek]; ai.innerHTML = "";
  $("rp-msg").hidden = true;
  $("rp-btn").hidden = !s.logged;
  $("rp-btn").textContent = saved ? "重新產生總評" : "請 Claude 寫這週總評";
  ai.hidden = !saved; if (!saved) return;
  const sp = document.createElement("p"); sp.className = "sum"; sp.textContent = saved.summary || ""; ai.appendChild(sp);
  [["highlights", "👍 這週的亮點"], ["focus", "🎯 下週專注"]].forEach(([k, label]) => {
    const list = Array.isArray(saved[k]) ? saved[k] : []; if (!list.length) return;
    const d = document.createElement("div"); const h = document.createElement("h3"); h.textContent = label; d.appendChild(h);
    const ul = document.createElement("ul"); list.forEach((t) => { const li = document.createElement("li"); li.textContent = String(t); ul.appendChild(li); });
    d.appendChild(ul); ai.appendChild(d);
  });
  const f = document.createElement("div"); f.className = "foot";
  f.textContent = (saved.createdAt ? "產生於 " + new Date(saved.createdAt).toLocaleString("zh-TW", { month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit" }) + "。" : "") + "由 Claude 產生，僅供參考。";
  ai.appendChild(f);
}
$("rp-prev").addEventListener("click", () => { rpWeek = shift(rpWeek, -7); renderReport(); });
$("rp-next").addEventListener("click", () => { const t = mondayOf(ymd(new Date())); if (rpWeek < t) { rpWeek = shift(rpWeek, 7); renderReport(); } });
const RP_PROMPT = "你是台灣的健康教練。以下 JSON 是使用者一週的健康紀錄：this_week 是本週統計，last_week 是前一週統計，days 是本週每天的紀錄，water_goal 是每日喝水目標杯數。" +
  "請用繁體中文寫這週的健康週報總評：引用實際數字、比較兩週的變化，語氣溫暖直接；不做醫療診斷。" +
  "只回 JSON，不要其他文字，格式：{\"summary\":\"三句內總結這週\",\"highlights\":[\"這週做得好的地方，2-3 點\"],\"focus\":[\"下週最值得專注的事，2-3 點，具體可執行\"]}\n\n資料：";
let rpBusy = false;
$("rp-btn").addEventListener("click", async () => {
  if (rpBusy) return;
  const msg = $("rp-msg"); msg.hidden = false;
  if (!sample) { msg.textContent = "目前無法使用 Claude（需要在 claude.ai 登入並允許），請稍後再試"; return; }
  const wk = rpWeek, round = (o) => JSON.parse(JSON.stringify(o, (k, v) => typeof v === "number" ? Math.round(v * 10) / 10 : v));
  const data = { week: wk + " ~ " + shift(wk, 6), water_goal: waterGoal(), this_week: round(weekStats(wk)), last_week: round(weekStats(shift(wk, -7))), days: weekSummary(shift(wk, 6)) };
  rpBusy = true; $("rp-btn").disabled = true; msg.textContent = "Claude 正在寫這週的總評…";
  try {
    const r = await sample.json(RP_PROMPT + JSON.stringify(data), { cache: false });
    const clean = (a) => (Array.isArray(a) ? a : []).slice(0, 4).map((t) => String(t).slice(0, 220));
    const entry = { summary: String(r.summary || "").slice(0, 400), highlights: clean(r.highlights), focus: clean(r.focus), createdAt: new Date().toISOString() };
    const weeks = { ...reports.weeks, [wk]: entry };
    const keep = Object.keys(weeks).sort().slice(-26); // keep about half a year of summaries
    reports = { weeks: Object.fromEntries(keep.map((k) => [k, weeks[k]])) };
    try { await setMeta("reports", reports); } catch (e) {}
    renderReport();
  } catch (e) {
    const c = e && e.code;
    msg.textContent = c === "not_granted" ? "未允許使用 Claude，無法產生總評" : c === "rate_limited" ? "目前使用量已達上限，請稍後再試" : "產生失敗，請檢查網路後再試一次";
  } finally { rpBusy = false; $("rp-btn").disabled = false; }
});

// ---------- profile / advice meta docs (ids start with "_", filtered out of the day list) ----------
let profile = {}, advice = null, metaLoaded = false;
// 生理性別 decides whether cycle tracking exists at all. Older journals without it but with period days count as 女性.
function sexOf() {
  if (profile && (profile.sex === "f" || profile.sex === "m")) return profile.sex;
  for (const r of days.values()) if (r.period && r.period.flow >= 1) return "f";
  return null;
}
const cycleOn = () => sexOf() === "f" && !(profile && profile.cycleOff);
function paintCycleMode() {
  const sx = sexOf();
  document.documentElement.classList.toggle("nocycle", !cycleOn());
  $("sex-ask").hidden = !(metaLoaded && sx === null);
  $("pf-cycle-wrap").hidden = sx !== "f";
  document.querySelectorAll("[data-sex]").forEach((b) => b.setAttribute("aria-pressed", b.dataset.sex === sx && profile.sex ? "true" : "false"));
}
async function setSex(sx) {
  const next = { ...profile, sex: sx };
  try { await setMeta("profile", next); } catch (e) {}
  profile = next;
  paintCycleMode(); renderCycle(); paintHome(); renderHistory(); renderReport(); paintSettings();
}
document.addEventListener("click", (e) => { const b = e.target.closest("[data-sex]"); if (b) setSex(b.dataset.sex); });
async function getMeta(name) {
  if (mode === "db") { const s = await col.doc("_" + name).get(); return s.exists ? s.data() : null; }
  try { return JSON.parse(localStorage.getItem("dailyRecord._" + name) || "null"); } catch (e) { return null; }
}
async function setMeta(name, obj) {
  if (mode === "db") await col.doc("_" + name).set(obj);
  else try { localStorage.setItem("dailyRecord._" + name, JSON.stringify(obj)); } catch (e) {}
}
async function loadMeta() {
  try { profile = (await getMeta("profile")) || {}; } catch (e) {}
  try { advice = await getMeta("advice"); } catch (e) {}
  try { wkAdvice = await getMeta("workoutAdvice"); } catch (e) {}
  try { const rp = await getMeta("reports"); reports = rp && rp.weeks && typeof rp.weeks === "object" ? rp : { weeks: {} }; } catch (e) {}
  renderReport(); paintWater();
  renderWkAdvice();
  try { const ib = await getMeta("inbody"); inbody = ib && Array.isArray(ib.entries) ? ib.entries.filter((e) => e && /^\d{4}-\d{2}-\d{2}$/.test(e.date)) : []; } catch (e) {}
  metaLoaded = true;
  renderWeight(); renderAdvice(); renderCycle(); renderInbody(); paintLastWeight(); renderPlan(); paintWorkout(); paintCycleMode(); paintHome();
}

// ---------- weight ----------
// daily weights, filled in with InBody weights on days without a daily entry
const weights = () => {
  const m = new Map();
  inbody.forEach((e) => { if (e.weight > 0) m.set(e.date, e.weight); });
  days.forEach((r, k) => { const w = r.health && r.health.weight; if (w > 0) m.set(k, w); });
  return [...m.keys()].sort().map((k) => ({ d: k, w: m.get(k) }));
};
function diffCell(el, delta) {
  el.classList.remove("up", "down");
  if (delta == null) { el.textContent = "—"; return; }
  const v = Math.round(delta * 10) / 10;
  el.textContent = (v > 0 ? "+" : "") + v.toFixed(1);
  if (v > 0) el.classList.add("up"); else if (v < 0) el.classList.add("down");
}
function renderWeight() {
  const ws = weights(), last = ws[ws.length - 1];
  $("wt-now").textContent = last ? last.w.toFixed(1) : "—";
  $("wt-now-l").textContent = last ? "目前體重（" + last.d.slice(5).replace("-", "/") + "）" : "目前體重（kg）";
  const before = (n) => { if (!last) return null; const lim = shift(last.d, -n); const p = ws.filter((x) => x.d <= lim).pop(); return p ? last.w - p.w : null; };
  diffCell($("wt-7"), before(7)); diffCell($("wt-30"), before(30));
  const g = $("wt-goal"); g.classList.remove("up", "down");
  g.textContent = last && profile.goal ? (Math.abs(last.w - profile.goal) < 0.05 ? "達標 🎉" : (last.w - profile.goal > 0 ? "−" : "+") + Math.abs(last.w - profile.goal).toFixed(1) + " kg") : "—";
  if (last && profile.height) {
    const bmi = last.w / Math.pow(profile.height / 100, 2);
    $("wt-bmi").textContent = bmi.toFixed(1);
    $("wt-bmi-l").textContent = "BMI · " + (bmi < 18.5 ? "過輕" : bmi < 24 ? "正常範圍" : bmi < 27 ? "過重" : "肥胖");
  } else { $("wt-bmi").textContent = "—"; $("wt-bmi-l").textContent = "BMI（設定身高後顯示）"; }
  paintSettings();

  // 30-day line chart
  const today = ymd(new Date()), start = shift(today, -29);
  const pts = ws.filter((x) => x.d >= start);
  const box = $("wt-chart"); box.innerHTML = "";
  if (!pts.length) { const p = document.createElement("p"); p.className = "empty"; p.textContent = "在「身體狀況」頁填上體重，這裡會畫出最近 30 天的變化。"; box.appendChild(p); return; }
  const vals = pts.map((p) => p.w).concat(profile.goal ? [profile.goal] : []);
  let lo = Math.floor(Math.min(...vals) - 1), hi = Math.ceil(Math.max(...vals) + 1);
  const W = 340, H = 170, L = 34, R = 8, T = 10, B = 24;
  const cs = getComputedStyle(document.documentElement), c = (v) => cs.getPropertyValue(v).trim();
  const dayIdx = (d) => Math.round((parse(d) - parse(start)) / 86400000);
  const x = (i) => L + (W - L - R) * i / 29, y = (w) => T + (H - T - B) * (1 - (w - lo) / (hi - lo));
  const svg = svgEl("svg", { viewBox: `0 0 ${W} ${H}`, role: "img", "aria-label": "最近 30 天體重折線圖" });
  const step = Math.max(1, Math.ceil((hi - lo) / 4));
  for (let v = lo; v <= hi; v += step) {
    svg.appendChild(svgEl("line", { x1: L, x2: W - R, y1: y(v), y2: y(v), stroke: c("--line"), "stroke-width": 1 }));
    const t = svgEl("text", { x: L - 6, y: y(v) + 4, "text-anchor": "end", "font-size": 10, fill: c("--muted") }); t.textContent = v; svg.appendChild(t);
  }
  if (profile.goal) {
    svg.appendChild(svgEl("line", { x1: L, x2: W - R, y1: y(profile.goal), y2: y(profile.goal), stroke: c("--body"), "stroke-width": 1, "stroke-dasharray": "4 3" }));
    const t = svgEl("text", { x: W - R, y: y(profile.goal) - 4, "text-anchor": "end", "font-size": 9, fill: c("--body") }); t.textContent = "目標 " + profile.goal + " kg"; svg.appendChild(t);
  }
  [0, 10, 20, 29].forEach((i) => { const t = svgEl("text", { x: x(i), y: H - 8, "text-anchor": "middle", "font-size": 9, fill: c("--muted") }); t.textContent = shift(start, i).slice(5).replace("-", "/"); svg.appendChild(t); });
  if (pts.length > 1) svg.appendChild(svgEl("polyline", { points: pts.map((p) => x(dayIdx(p.d)) + "," + y(p.w)).join(" "), fill: "none", stroke: c("--meal"), "stroke-width": 2, "stroke-linejoin": "round" }));
  pts.forEach((p, i) => svg.appendChild(svgEl("circle", { cx: x(dayIdx(p.d)), cy: y(p.w), r: i === pts.length - 1 ? 4 : 2.5, fill: c("--meal") })));
  box.appendChild(svg);
}
function paintLastWeight() {
  const p = weights().filter((x) => x.d < cur).pop();
  $("lastweight").textContent = p ? "上次：" + p.w.toFixed(1) + " kg（" + p.d.slice(5).replace("-", "/") + "）" : "";
}
function paintSettings() {
  $("pf-height").value = profile.height || ""; $("pf-goal").value = profile.goal || ""; $("pf-cycle").checked = !profile.cycleOff;
  paintCycleMode();
  $("pf-water").value = profile.waterGoal || ""; $("pf-sleep").value = profile.sleepGoal || ""; $("pf-protein").value = profile.proteinGoal || "";
  const w = weights().pop();
  $("pf-protein-hint").textContent = w ? "建議約 " + Math.round(w.w * 1.2) + " g（體重 × 1.2）" : "建議約 體重 × 1.2 g";
}
$("pf-save").addEventListener("click", async () => {
  const next = { ...profile };
  [["height", "pf-height", 100, 250, false], ["goal", "pf-goal", 20, 300, false], ["waterGoal", "pf-water", 4, 20, true],
   ["sleepGoal", "pf-sleep", 5, 10, false], ["proteinGoal", "pf-protein", 20, 200, true]].forEach(([key, id, lo, hi, whole]) => {
    const raw = $(id).value.trim();
    if (raw === "") { delete next[key]; return; }
    const v = whole ? Math.round(Number(raw)) : Number(raw);
    if (v >= lo && v <= hi) next[key] = v;
  });
  if ($("pf-cycle").checked) delete next.cycleOff; else next.cycleOff = true;
  const msg = $("pf-msg"); msg.hidden = false;
  try { await setMeta("profile", next); profile = next; msg.textContent = "已儲存目標 ✓"; paintCycleMode(); renderHistory(); renderWeight(); renderCycle(); paintWater(); renderReport(); paintHome(); paintSettings(); }
  catch (e) { msg.textContent = "儲存失敗，請再試一次"; }
});

