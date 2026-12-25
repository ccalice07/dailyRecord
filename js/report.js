// 健康日誌 — weekly health report.
// Loaded by index.html as a classic script; all files share one global scope.
// ---------- weekly report ----------
let reports = { weeks: {} };
const mondayOf = (d) => shift(d, -((parse(d).getDay() + 6) % 7));
let rpWeek = mondayOf(ymd(new Date()));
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
    sleepH: sl.length ? mean(sl) / 60 : null, sleepQ: mean(q), nap: recs.reduce((a, r) => a + ((r.sleep || {}).nap || 0), 0) || null,
    sleep7: sl.length ? sl.filter((m) => m >= sleepGoal() * 60).length : null,
    kcal: nuts.length ? mean(nuts.map((n) => n.kcal)) : null, protein: nuts.length ? mean(nuts.map((n) => n.protein)) : null,
    water: wat.length ? mean(wat) : null, waterMet: wat.length ? wat.filter((v) => v >= goal).length : null,
    strength: recs.filter((r) => ["A", "B"].includes((r.health || {}).workout)).length,
    active: activeDaysOfWeek(days, mon), // against weeklyGoal(); shown in the row label
    exMin: recs.reduce((a, r) => a + ((r.health || {}).exercise || 0), 0),
    mood: mean(hv("mood")), energy: mean(hv("energy")),
    topSym: topSym ? topSym[0] + "（" + topSym[1] + " 天）" : null,
    wDelta: ws.length >= 2 ? ws[ws.length - 1].w - ws[0].w : null, wLast: ws.length ? ws[ws.length - 1].w : null,
    period: recs.filter((r) => (r.period || {}).flow >= 1).length || null,
  };
}
// [group, label, key, decimals, unit, better: 1 higher / -1 lower / 0 neutral]
const RP_ROWS = [
  ["睡眠", "平均睡眠", "sleepH", 1, " 小時", 1], ["睡眠", "睡眠達標", "sleep7", 0, " 晚", 1], ["睡眠", "平均品質", "sleepQ", 1, "／5", 1], ["睡眠", "小睡合計", "nap", 0, " 分", 0],
  ["飲食", "平均熱量", "kcal", 0, " 大卡", 0], ["飲食", "平均蛋白質", "protein", 0, " g", 1], ["飲食", "平均喝水", "water", 1, " 杯", 1], ["飲食", "喝水達標", "waterMet", 0, " 天", 1],
  ["運動", "運動天數", "active", 0, " 天", 1], ["運動", "肌力訓練", "strength", 0, " 次", 1], ["運動", "運動總時間", "exMin", 0, " 分", 1],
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
    const v = s[k]; if (v == null || (v === 0 && !["strength", "exMin", "active"].includes(k))) return;
    if (k === "exMin" && v === 0 && s.strength === 0) return;
    if (g !== group) { const h = document.createElement("div"); h.className = "rp-group"; h.textContent = g; box.appendChild(h); group = g; }
    const row = document.createElement("div"); row.className = "rp-row";
    const a = document.createElement("span"); a.textContent = label;
    const b = document.createElement("span"); b.className = "v";
    b.textContent = k === "active" ? v + "／" + weeklyGoal() + unit + (v >= weeklyGoal() ? " ✓" : "")
      : dec < 0 ? v : (k === "wDelta" && v > 0 ? "+" : "") + Number(v).toFixed(dec) + unit;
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
  if (!sample) { msg.textContent = aiErrText({ code: "unavailable" }); return; }
  const wk = rpWeek, round = (o) => JSON.parse(JSON.stringify(o, (k, v) => typeof v === "number" ? Math.round(v * 10) / 10 : v));
  const data = { week: wk + " ~ " + shift(wk, 6), water_goal: waterGoal(), workout_goal_days: weeklyGoal(), this_week: round(weekStats(wk)), last_week: round(weekStats(shift(wk, -7))), days: weekSummary(shift(wk, 6)) };
  rpBusy = true; $("rp-btn").disabled = true; msg.textContent = "Claude 正在寫這週的總評…";
  try {
    const r = await askAI(RP_PROMPT + JSON.stringify(data) + aiLangNote(uiLang), { cache: false }, "這一週和上一週的紀錄統計");
    const clean = (a) => (Array.isArray(a) ? a : []).slice(0, 4).map((t) => String(t).slice(0, 220));
    const entry = { summary: String(r.summary || "").slice(0, 400), highlights: clean(r.highlights), focus: clean(r.focus), createdAt: new Date().toISOString() };
    const weeks = { ...reports.weeks, [wk]: entry };
    const keep = Object.keys(weeks).sort().slice(-26); // keep about half a year of summaries
    reports = { weeks: Object.fromEntries(keep.map((k) => [k, weeks[k]])) };
    try { await setMeta("reports", reports); } catch (e) { reportError("saveReport", e, "週報已產生，但沒存起來"); }
    renderReport();
  } catch (e) {
    msg.textContent = aiErrText(e);
  } finally { rpBusy = false; $("rp-btn").disabled = false; }
});
