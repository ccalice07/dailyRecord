// 健康日誌 — InBody, weight and the goals form.
// Loaded by index.html as a classic script; all files share one global scope.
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
  if (trialRefuse()) return;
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
    const r = await askAI(IB_PROMPT, { images: [blob] }, "這張身體組成報告的照片（先縮小）");
    if (!r || r.is_inbody === false) { m.textContent = "這張照片看起來不是 InBody 報告，換一張再試，或直接手動輸入"; return; }
    ibFill(r); m.textContent = "已填入讀到的數值，請核對一下，沒問題再按「加入這次量測」";
  } catch (e) {
    m.textContent = aiErrText(e, "讀取失敗，請換一張清楚的照片或手動輸入");
  }
});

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
// [profile key, input id, min, max, whole number, unit]
const PF_FIELDS = [["sleepGoal", "pf-sleep", 5, 10, false, "小時"], ["waterGoal", "pf-water", 4, 20, true, "杯"],
  ["proteinGoal", "pf-protein", 20, 200, true, "g"], ["goal", "pf-goal", 20, 300, false, "kg"],
  ["height", "pf-height", 100, 250, false, "cm"], ["weeklyWorkouts", "pf-weekly", 1, 7, true, "天"], ["kcalGoal", "pf-kcal", 800, 5000, true, "大卡"]];
// One field's message under the input; empty text clears it.
function fieldErr(id, text) {
  const inp = $(id); let el = $(id + "-err");
  if (!el) { el = document.createElement("small"); el.className = "field-err"; el.id = id + "-err"; inp.insertAdjacentElement("afterend", el); }
  el.textContent = text; el.hidden = !text;
  if (text) { inp.setAttribute("aria-invalid", "true"); inp.setAttribute("aria-describedby", el.id); }
  else { inp.removeAttribute("aria-invalid"); inp.removeAttribute("aria-describedby"); }
}
// "" when ok; otherwise what's wrong, with the allowed range.
function rangeErr(raw, lo, hi, whole, unit) {
  const v = Number(raw);
  if (!Number.isFinite(v)) return "請輸入數字";
  if (whole && !Number.isInteger(v)) return "請輸入整數（" + lo + "–" + hi + " " + unit + "）";
  return v >= lo && v <= hi ? "" : "請輸入 " + lo + "–" + hi + " " + unit;
}
function paintSettings() {
  if (typeof paintAvatar === "function") paintAvatar();
  paintLock(); // js/lock.js
  $("pf-height").value = profile.height || ""; $("pf-goal").value = profile.goal || ""; $("pf-cycle").checked = !profile.cycleOff;
  $("pf-ai").checked = aiAgreed();
  paintCycleMode();
  $("pf-weekly").value = profile.weeklyWorkouts || "";
  $("pf-type").value = profile.goalType || ""; $("pf-age").value = profile.ageBand || "";
  PF_FIELDS.forEach(([, id]) => fieldErr(id, ""));
  $("pf-water").value = profile.waterGoal || ""; $("pf-sleep").value = profile.sleepGoal || ""; $("pf-protein").value = profile.proteinGoal || ""; $("pf-kcal").value = profile.kcalGoal || "";
  const w = weights().pop();
  $("pf-protein-hint").textContent = w ? "建議約 " + Math.round(w.w * 1.2) + " g（體重 × 1.2）" : "建議約 體重 × 1.2 g";
}
// AI consent, changed in 隱私與資料: saved right away (askAI in js/core.js reads it).
$("pf-ai").addEventListener("change", async () => {
  const next = { ...profile, aiConsent: $("pf-ai").checked };
  if (next.aiConsent) aiDeclined = false;
  try { await setMeta("profile", next); profile = next; toast(next.aiConsent ? "已允許使用 AI 功能" : "已關閉 AI 功能，資料不會再送給 Claude"); }
  catch (e) { $("pf-ai").checked = aiAgreed(); reportError("aiToggle", e, "設定沒存起來，請再試一次"); }
});
PF_FIELDS.forEach(([, id]) => $(id).addEventListener("input", () => fieldErr(id, "")));
$("pf-save").addEventListener("click", async () => {
  const next = { ...profile }, bad = [];
  PF_FIELDS.forEach(([key, id, lo, hi, whole, unit]) => {
    const raw = $(id).value.trim();
    // type=number gives "" for text it can't read (e.g. "abc"): validity.badInput tells that apart from empty
    if (raw === "" && !$(id).validity.badInput) { fieldErr(id, ""); delete next[key]; return; }
    const err = raw === "" ? "請輸入數字" : rangeErr(raw, lo, hi, whole, unit);
    fieldErr(id, err);
    if (err) bad.push(id); else next[key] = Number(raw);
  });
  const msg = $("pf-msg"); msg.hidden = false;
  if (bad.length) { msg.textContent = "有 " + bad.length + " 個欄位需要修正，還沒有儲存"; $(bad[0]).focus(); return; }
  if ($("pf-cycle").checked) delete next.cycleOff; else next.cycleOff = true;
  [["goalType", "pf-type"], ["ageBand", "pf-age"]].forEach(([k, id]) => { if ($(id).value) next[k] = $(id).value; else delete next[k]; });
  try { await setMeta("profile", next); profile = next; msg.textContent = "已儲存目標 ✓"; paintCycleMode(); renderHistory(); renderWeight(); renderCycle(); paintWater(); renderReport(); paintHome(); paintSettings(); }
  catch (e) { msg.textContent = "儲存失敗，請再試一次"; }
});
