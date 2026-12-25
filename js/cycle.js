// 健康日誌 — menstrual cycle: prediction, phase tips, past periods.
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
// Period starts and lengths don't depend on the asOf date, so they are worked out once per change in period days.
// The cache key lists every period day with its flow; it changes whenever any period entry does.
let periodCache = { sig: null, starts: [], lens: [] };
function periodStarts() {
  let sig = ""; const ks = [];
  for (const [k, r] of days) { const f = r.period && r.period.flow; if (f >= 1) { sig += k + f; ks.push(k); } }
  if (sig === periodCache.sig) return periodCache;
  const heavy = ks.filter((k) => days.get(k).period.flow >= 2).sort(), set = new Set(heavy);
  const starts = heavy.filter((k) => { for (let i = 1; i <= 10; i++) if (set.has(shift(k, -i))) return false; return true; });
  const lens = starts.map((s) => { let n = 0, d = s; while (((days.get(d) || {}).period || {}).flow >= 1 && n < 15) { n++; d = shift(d, 1); } return n; });
  return (periodCache = { sig, starts, lens });
}
function cycleInfo(asOf) {
  const all = periodStarts(); let n = 0; while (n < all.starts.length && all.starts[n] <= asOf) n++;
  if (!n) return null;
  const starts = all.starts.slice(0, n), lens = all.lens.slice(0, n);
  const gaps = []; for (let i = 1; i < starts.length; i++) { const g = diffDays(starts[i - 1], starts[i]); if (g >= 21 && g <= 45) gaps.push(g); }
  const roundMean = (a) => Math.round(mean(a));
  const rg = gaps.slice(-6), rl = lens.slice(-6).filter((n) => n >= 2 && n <= 10);
  const cycleLen = rg.length ? roundMean(rg) : 28, periodLen = rl.length ? roundMean(rl) : 5;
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
