// 健康日誌 — meals, frequent meals, nutrition and photo estimates, water, goals.
// Loaded by index.html as a classic script; all files share one global scope.
// ---------- meals ----------
// 常吃的: meals eaten 2+ times in the last 60 days (other days), most frequent first.
// 常吃的: pinned meals first, then meals eaten 2+ times in the last 60 days (other days). Hidden ones are skipped.
let favEditing = false;
const favPins = () => Array.isArray(profile.favPin) ? profile.favPin.filter((x) => x && x.food) : [];
const favHides = () => Array.isArray(profile.favHide) ? profile.favHide : [];
async function saveFavPrefs(pin, hide) {
  profile = { ...profile, favPin: pin.slice(0, 12), favHide: hide.slice(0, 50) };
  if (!profile.favPin.length) delete profile.favPin;
  if (!profile.favHide.length) delete profile.favHide;
  try { await setMeta("profile", profile); } catch (e) { reportError("saveFavs", e, "常吃設定沒存起來，請再試一次"); }
  renderFavMeals();
}
function pinFav(food, nut) {
  const pin = favPins().filter((x) => x.food !== food);
  pin.push({ food, nut: nut || undefined });
  saveFavPrefs(pin, favHides().filter((f) => f !== food));
}
$("fav-edit").addEventListener("click", () => { favEditing = !favEditing; renderFavMeals(); });
function renderFavMeals() {
  const from = shift(ymd(new Date()), -60), map = new Map();
  days.range(from).filter((k) => k !== cur).forEach((k) => {
    (days.get(k).meals || []).forEach((m) => {
      const f = String(m.food || "").trim(); if (!f) return;
      const e = map.get(f) || { food: f, n: 0, last: "", nut: null };
      e.n++; e.last = k; if (m.nut) e.nut = m.nut;
      map.set(f, e);
    });
  });
  const pins = favPins(), hide = new Set(favHides()), pinned = new Set(pins.map((x) => x.food));
  const auto = [...map.values()].filter((e) => e.n >= 2 && !pinned.has(e.food) && !hide.has(e.food)).sort((a, b) => b.n - a.n || b.last.localeCompare(a.last));
  const todayNut = (f) => ((draft.meals || []).find((m) => m.food === f && m.nut) || {}).nut;
  const list = [...pins.map((x) => ({ food: x.food, nut: (map.get(x.food) || {}).nut || x.nut || todayNut(x.food) || null, n: (map.get(x.food) || {}).n || 0, pin: true })), ...auto].slice(0, Math.max(6, pins.length));
  const box = $("favchips"); box.innerHTML = "";
  $("favs").hidden = !list.length && !hide.size;
  $("fav-edit").textContent = favEditing ? "完成" : "編輯";
  list.forEach((e) => {
    const wrap = document.createElement("div"); wrap.className = "fav" + (e.pin ? " pinned" : "");
    const b = document.createElement("button"); b.type = "button"; b.title = e.food;
    const t = document.createElement("b"); t.textContent = (e.pin ? "📌 " : "") + e.food; b.appendChild(t);
    const sm = document.createElement("small"); sm.textContent = (e.nut && e.nut.kcal ? "約 " + e.nut.kcal + " 大卡" : "") + (e.nut && e.nut.kcal && e.n ? "・" : "") + (e.n ? "吃過 " + e.n + " 次" : (e.nut && e.nut.kcal ? "" : "釘選")); b.appendChild(sm);
    b.addEventListener("click", () => {
      if (favEditing) return;
      const meal = { type: guessMeal(), time: nowHM(), food: e.food, feel: "" };
      const ref = knownNut(e.food); if (ref) meal.nut = ref; else if (e.nut) meal.nut = { ...e.nut };
      (draft.meals || (draft.meals = [])).push(meal);
      markDirty(); paintMeals();
      if (!meal.nut) estimate(meal);
      const msg = $("favmsg"); msg.hidden = false; msg.textContent = "已加入：" + meal.type + " " + e.food + (meal.nut ? "（沿用上次的營養估算）" : "");
      clearTimeout(renderFavMeals.t); renderFavMeals.t = setTimeout(() => { msg.hidden = true; }, 4000);
    });
    wrap.appendChild(b);
    if (favEditing) {
      const tools = document.createElement("div"); tools.className = "favtools";
      const pb = document.createElement("button"); pb.type = "button"; pb.textContent = e.pin ? "取消釘選" : "📌 釘選";
      pb.addEventListener("click", () => e.pin ? saveFavPrefs(favPins().filter((x) => x.food !== e.food), favHides()) : pinFav(e.food, e.nut));
      const hb = document.createElement("button"); hb.type = "button"; hb.textContent = "隱藏";
      hb.addEventListener("click", () => saveFavPrefs(favPins().filter((x) => x.food !== e.food), [...favHides().filter((f) => f !== e.food), e.food]));
      tools.append(pb, hb); wrap.appendChild(tools);
    }
    box.appendChild(wrap);
  });
  if (favEditing && hide.size) {
    const r = document.createElement("button"); r.type = "button"; r.className = "linkbtn"; r.textContent = "已隱藏 " + hide.size + " 個・全部顯示";
    r.addEventListener("click", () => saveFavPrefs(favPins(), []));
    box.appendChild(r);
  }
}
// Manually corrected nutrition is kept per food in profile.nutRef and reused for that food from then on,
// instead of asking Claude again (AI estimates for the same meal can differ from day to day).
const NUTREF_MAX = 300;
const nutRef = () => profile && profile.nutRef && typeof profile.nutRef === "object" ? profile.nutRef : {};
const knownNut = (food) => { const r = nutRef()[food]; return r ? { ...r } : null; };
async function saveNutRef(food, nut) {
  const ref = { ...nutRef() }; delete ref[food]; ref[food] = nut;
  const keys = Object.keys(ref); keys.slice(0, Math.max(0, keys.length - NUTREF_MAX)).forEach((k) => delete ref[k]);
  profile = { ...profile, nutRef: ref };
  try { await setMeta("profile", profile); } catch (e) { reportError("saveNutRef", e, "營養修正沒存成參考值，下次還會重新估算"); }
}
// Fills meal.nut from a manual reference if there is one; otherwise asks Claude.
function fillNut(meal) { const k = knownNut(meal.food); if (k) { meal.nut = k; return true; } estimate(meal); return false; }
// Inline editor for one meal: changing what was eaten re-runs the nutrition estimate;
// changing the numbers stores them as a manual value (locked: no AI estimate replaces it).
let editingMeal = null;
function mealEditor(m) {
  const f = document.createElement("div"); f.className = "mealedit";
  const row = document.createElement("div"); row.className = "row3";
  const tl = document.createElement("label"); tl.className = "f"; tl.textContent = "餐別";
  const ty = document.createElement("select"); ["早餐", "午餐", "晚餐", "點心", "飲料", "宵夜"].forEach((o) => { const op = document.createElement("option"); op.textContent = o; ty.appendChild(op); }); ty.value = m.type; tl.appendChild(ty);
  const hl = document.createElement("label"); hl.className = "f"; hl.textContent = "時間";
  const tm = document.createElement("input"); tm.type = "time"; tm.value = m.time || ""; hl.appendChild(tm);
  row.append(tl, hl);
  const fl = document.createElement("label"); fl.className = "f"; fl.textContent = "吃了什麼";
  const fd = document.createElement("input"); fd.type = "text"; fd.maxLength = 300; fd.value = m.food; fl.appendChild(fd);
  const el = document.createElement("label"); el.className = "f"; el.textContent = "吃完感覺";
  const fe = document.createElement("input"); fe.type = "text"; fe.maxLength = 100; fe.value = m.feel || ""; el.appendChild(fe);
  const nl = document.createElement("div"); nl.className = "row4";
  const NUT_IN = [["kcal", "大卡"], ["protein", "蛋白質 g"], ["carbs", "碳水 g"], ["fat", "脂肪 g"]].map(([k, t]) => {
    const l = document.createElement("label"); l.className = "f"; l.textContent = t;
    const i = document.createElement("input"); i.type = "number"; i.min = "0"; i.max = "5000"; i.inputMode = "numeric"; i.value = m.nut && m.nut[k] != null ? m.nut[k] : ""; i.dataset.k = k;
    l.appendChild(i); nl.appendChild(l); return i;
  });
  const nutStr = () => NUT_IN.map((i) => i.value).join(","), nutBefore = nutStr();
  const pl = document.createElement("label"); pl.className = "f check";
  const pc = document.createElement("input"); pc.type = "checkbox"; pc.checked = favPins().some((x) => x.food === m.food); pl.append(pc, document.createTextNode("釘選到「常吃的」"));
  // photos: add (several at once) or take away, applied on 儲存修改 (the pictures themselves are in js/photos.js)
  const picsBefore = mealPhotos(m); let pics = picsBefore.map((id) => ({ id }));
  const pr = elt("div", { className: "mealedit-pic" }), pmsg = elt("p", { className: "fieldlabel", role: "status", hidden: true });
  const paintPic = () => {
    const kids = [elt("div", { className: "m-pics-row" }, ...photoChips(pics, (i) => { pics.splice(i, 1); paintPic(); (pr.querySelector(".m-pics-x") || pr.querySelector("label")).focus(); }))];
    if (pics.length < MEAL_PHOTOS_MAX) {
      const inp = elt("input", { type: "file", accept: "image/*", multiple: true, className: "sr-only", id: "me-pic-in" });
      const lb = elt("label", { className: "linkbtn", htmlFor: "me-pic-in" }, pics.length ? "📷 再加照片（還可以 " + (MEAL_PHOTOS_MAX - pics.length) + " 張）" : "📷 加照片（可以多選）");
      inp.addEventListener("change", async () => { const got = await pickMealPhotos(inp.files, MEAL_PHOTOS_MAX - pics.length, pmsg); if (got.length) { pics.push(...got); paintPic(); } });
      kids.push(lb, inp);
    }
    kids.push(pmsg); pr.replaceChildren(...kids);
  };
  paintPic();
  const acts = document.createElement("div"); acts.className = "acts";
  const ok = document.createElement("button"); ok.type = "button"; ok.className = "btn primary"; ok.textContent = "儲存修改";
  const no = document.createElement("button"); no.type = "button"; no.className = "btn"; no.textContent = "取消";
  acts.append(ok, no);
  ok.addEventListener("click", () => {
    const food = fd.value.trim(); if (!food) { fd.focus(); return; }
    const changed = food !== m.food, nutEdited = nutStr() !== nutBefore && NUT_IN.some((i) => i.value !== "");
    m.type = ty.value; m.time = tm.value || ""; m.food = food; m.feel = fe.value.trim();
    const ids = pics.map((p) => p.id);
    if (ids.join() !== picsBefore.join()) setMealPhotos(m, ids, picsBefore);
    if (nutEdited) {
      const n = { ...(m.nut || {}) }; NUT_IN.forEach((i) => { n[i.dataset.k] = toNum(i.value); });
      delete n.basis; n.manual = true; m.nut = n; delete m._err; saveNutRef(food, n);
    } else if (changed) { delete m.nut; delete m._err; }
    editingMeal = null; markDirty(); paintMeals();
    if (changed && !nutEdited && fillNut(m)) paintMeals();
    const was = favPins().some((x) => x.food === food);
    if (pc.checked && !was) pinFav(food, m.nut); else if (!pc.checked && was) saveFavPrefs(favPins().filter((x) => x.food !== food), favHides());
  });
  no.addEventListener("click", () => { editingMeal = null; paintMeals(); });
  const nh = document.createElement("div"); nh.className = "fieldlabel"; nh.textContent = "營養（改了數字就會鎖定，之後同樣的餐點都用這組數字）";
  f.append(row, fl, el, pr, nh, nl, pl, acts);
  return f;
}
function paintMeals() {
  if (lastPhotoMeal && !draft.meals.includes(lastPhotoMeal)) { lastPhotoMeal = null; $("photostatus").hidden = true; } // deleted, or another day
  renderFavMeals();
  const box = $("meals"); box.innerHTML = "";
  const list = (draft.meals || []).slice().sort((a, b) => (a.time || "99").localeCompare(b.time || "99"));
  if (!list.length) { box.hidden = true; return; } // nothing to list: the form below is enough
  box.hidden = false;
  list.forEach((m) => {
    const row = document.createElement("div"); row.className = "meal";
    const tag = document.createElement("div"); tag.className = "tag"; tag.textContent = m.type;
    const t = document.createElement("span"); t.className = "num"; t.textContent = m.time || ""; tag.appendChild(t);
    const what = document.createElement("div"); what.className = "what"; what.textContent = m.food;
    if (m.feel) { const s = document.createElement("small"); s.textContent = "感覺：" + m.feel; what.appendChild(s); }
    if (m.nut) {
      const s = document.createElement("span"); s.className = "nut num";
      s.textContent = "約 " + m.nut.kcal + " 大卡 · 蛋白質 " + m.nut.protein + "g · 碳水 " + m.nut.carbs + "g · 脂肪 " + m.nut.fat + "g";
      what.appendChild(s);
      if (m.nut.manual) { const b = document.createElement("small"); b.textContent = "🔒 手動修正的數值"; what.appendChild(b); }
      else if (m.nut.basis) { const b = document.createElement("small"); b.textContent = "估算依據：" + m.nut.basis; what.appendChild(b); }
    } else if (m._busy) {
      const s = document.createElement("span"); s.className = "nut wait"; s.textContent = "Claude 正在估算營養…"; what.appendChild(s);
    } else if (sample) {
      const nb = document.createElement("button"); nb.type = "button"; nb.className = "nutbtn";
      nb.textContent = m._err ? m._err + "，再試一次" : "估算營養";
      nb.addEventListener("click", () => estimate(m));
      what.appendChild(nb);
    } else {
      const nb = document.createElement("button"); nb.type = "button"; nb.className = "nutbtn";
      nb.textContent = m._miss ? "找不到營養資料・自己填" : "查內建資料";
      nb.addEventListener("click", () => { if (m._miss) { editingMeal = m; paintMeals(); } else estimate(m); });
      what.appendChild(nb);
    }
    const x = document.createElement("button"); x.type = "button"; x.textContent = "×"; x.setAttribute("aria-label", "刪除這一餐");
    x.addEventListener("click", () => undoable("已刪除：" + m.type + " " + m.food, () => { draft.meals = draft.meals.filter((q) => q !== m); paintMeals(); }));
    const ed = document.createElement("button"); ed.type = "button"; ed.textContent = "✏️"; ed.setAttribute("aria-label", "修改這一餐"); ed.style.fontSize = "15px";
    ed.addEventListener("click", () => { editingMeal = m; paintMeals(); });
    const acts = document.createElement("div"); acts.className = "acts2"; acts.append(ed, x);
    row.append(tag, what, acts);
    if (mealPhotos(m).length) { row.classList.add("haspic"); row.prepend(mealThumb(m)); }
    if (editingMeal === m) row.replaceChildren(mealEditor(m));
    box.appendChild(row);
  });
  paintNutTotal();
}
const sumNut = (meals) => {
  const withN = (meals || []).filter((m) => m.nut);
  if (!withN.length) return null;
  const s = { kcal: 0, protein: 0, carbs: 0, fat: 0, fiber: 0, sodium: 0, n: withN.length };
  withN.forEach((m) => { for (const k in m.nut) if (typeof m.nut[k] === "number") s[k] += m.nut[k]; });
  return s;
};
function paintNutTotal() {
  const box = $("nuttotal"), s = sumNut(draft.meals);
  box.innerHTML = ""; box.hidden = !s; if (!s) return;
  [["kcal", "大卡"], ["protein", "蛋白質 g"], ["carbs", "碳水 g"], ["fat", "脂肪 g"], ["fiber", "膳食纖維 g"]].forEach(([k, label]) => {
    const c = document.createElement("div"); c.className = "cell";
    const n = document.createElement("span"); n.className = "num"; n.textContent = Math.round(s[k]);
    const l = document.createElement("span"); l.textContent = label;
    c.append(n, l); box.appendChild(c);
  });
  const f = document.createElement("div"); f.className = "foot";
  f.textContent = "今天合計（" + s.n + " 餐）· 鈉 " + Math.round(s.sodium) + "mg" + (sample ? " · Claude 依描述估算，僅供參考" : " · 內建參考值估算，僅供參考");
  box.appendChild(f);
}

// ---------- nutrition estimate ----------
let sample = null;
const NUT_PROMPT = "你是台灣的營養師。請依照下面這一餐的描述，估算整份的營養成分。份量沒寫清楚時，用台灣外食或家常的一般份量。" +
  "只回 JSON，不要任何其他文字，格式：" +
  "{\"kcal\":數字,\"protein_g\":數字,\"carbs_g\":數字,\"fat_g\":數字,\"fiber_g\":數字,\"sodium_mg\":數字,\"assumption\":\"一句話說明你假設的份量，30 字內，繁體中文\"}\n\n餐點：";
const toNum = (v) => { const n = Number(v); return isFinite(n) && n >= 0 ? Math.round(n) : 0; };
// Without AI (the App, GitHub Pages) the built-in table in js/lib/foods.js fills the numbers; a meal it
// doesn't know gets a 「自己填」 button that opens the editor.
function localNut(m) {
  const n = nutFromText(m.food);
  if (n) { m.nut = n; delete m._miss; } else m._miss = true;
  return !!n;
}
async function estimate(m) {
  if (!sample) { if (!m.nut || !m.nut.manual) { if (localNut(m)) markDirty(); paintMeals(); } return; }
  if (m._busy) return;
  m._busy = true; delete m._err; paintMeals();
  try {
    const r = await askAI([{ role: "user", content: NUT_PROMPT + m.type + "：" + m.food + aiLangNote(uiLang) }], { modelTier: "quick" }, "餐別和你寫的餐點內容", true);
    if (m.nut && m.nut.manual) { delete m._busy; return; } // corrected by hand while Claude was working
    m.nut = { kcal: toNum(r.kcal), protein: toNum(r.protein_g), carbs: toNum(r.carbs_g), fat: toNum(r.fat_g), fiber: toNum(r.fiber_g), sodium: toNum(r.sodium_mg), basis: String(r.assumption || "").slice(0, 80) };
    delete m._busy;
    // the form may have reloaded from the store meanwhile: find the same meal again
    const target = draft.meals.includes(m) ? m : draft.meals.find((q) => !q.nut && q.food === m.food && q.type === m.type && q.time === m.time);
    if (target && !(target.nut && target.nut.manual)) { target.nut = m.nut; delete target._busy; markDirty(); paintMeals(); saveDraft(); }
  } catch (e) {
    delete m._busy;
    if (e && e.code === "not_granted") { sample = null; m._err = null; $("savemsg").textContent = aiErrText(e); }
    else if (e && e.code === "declined") m._err = null; // no AI: the meal stays without numbers, filled in by hand if wanted
    else m._err = e && e.code === "rate_limited" ? "目前使用量已達上限" : "估算失敗";
    if (draft.meals.includes(m)) paintMeals();
  }
}
function guessMeal() {
  const h = new Date().getHours();
  return h < 10 ? "早餐" : h < 14 ? "午餐" : h < 17 ? "點心" : h < 21 ? "晚餐" : "宵夜";
}
// Suggestions from the built-in table while typing (only without AI: with AI the numbers come from Claude).
function paintFoodSug() {
  const box = $("m-sug"), text = $("m-food").value;
  const list = sample || !text.trim() ? [] : matchFoods(text, 5);
  box.innerHTML = ""; box.hidden = !list.length;
  list.forEach((f) => {
    const b = document.createElement("button"); b.type = "button";
    const t = document.createElement("b"); t.textContent = f.name;
    const sm = document.createElement("small"); sm.textContent = f.serving + "・約 " + f.nut.kcal + " 大卡";
    b.append(t, sm);
    b.addEventListener("click", () => {
      const parts = splitFoods($("m-food").value); parts[Math.max(0, parts.length - 1)] = f.name;
      $("m-food").value = parts.join("、"); box.hidden = true; $("m-food").focus();
    });
    box.appendChild(b);
  });
}
$("m-food").addEventListener("input", paintFoodSug);
$("m-add").addEventListener("click", () => {
  const food = $("m-food").value.trim();
  if (!food) { $("m-food").focus(); $("m-food").placeholder = "請先寫下吃了什麼"; return; }
  const meal = { type: $("m-type").value, time: $("m-time").value || "", food, feel: $("m-feel").value.trim() };
  takePendingPhoto(meal); // 「📷 加照片」 (js/photos.js)
  (draft.meals || (draft.meals = [])).push(meal);
  $("m-food").value = ""; $("m-feel").value = ""; $("m-sug").hidden = true;
  fillNut(meal); markDirty(); paintMeals();
});

// ---------- photo estimate ----------
const PHOTO_PROMPT = "這張照片是使用者的一餐。你是台灣的營養師，請辨識照片裡的每樣食物，依餐具大小估計各自的份量，再估算整份的營養成分。" +
  "只回 JSON，不要任何其他文字，格式：" +
  "{\"is_food\":true,\"food\":\"繁體中文，列出每樣食物和估計份量，例如：黑胡椒牛柳炒洋蔥（牛肉約120g）、白飯約1碗、燙菠菜約100g\"," +
  "\"kcal\":數字,\"protein_g\":數字,\"carbs_g\":數字,\"fat_g\":數字,\"fiber_g\":數字,\"sodium_mg\":數字,\"assumption\":\"一句話說明份量和烹調方式的假設，30 字內\"}" +
  "。如果照片裡不是食物，回 {\"is_food\":false}。";
// Decodes a picked photo. createImageBitmap first: on some Android phones Image.decode() fails on large
// camera photos. Also used for the profile picture (launcher.js).
async function decodeImage(file) {
  if (typeof createImageBitmap === "function") { try { const b = await createImageBitmap(file, { imageOrientation: "from-image" }); return { img: b, w: b.width, h: b.height }; } catch (e) { /* fall back */ } }
  const url = URL.createObjectURL(file);
  try { const img = new Image(); img.src = url; await img.decode(); return { img, w: img.naturalWidth, h: img.naturalHeight }; }
  finally { setTimeout(() => URL.revokeObjectURL(url), 0); }
}
async function shrink(file) {
  {
    const { img, w, h } = await decodeImage(file);
    const scale = Math.min(1, 1280 / Math.max(w, h));
    const c = document.createElement("canvas");
    c.width = Math.round(w * scale); c.height = Math.round(h * scale);
    c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
    return await new Promise((res, rej) => c.toBlob((b) => b ? res(b) : rej(new Error("toBlob")), "image/jpeg", 0.85));
  }
}
let photoBusy = false, photoAI = false, photoMax = MEAL_PHOTOS_MAX, lastPhotoMeal = null;
// 拍照估算 (one photo) and 加入多張照片 (several, with Claude): the photos are kept for 美食手帳 (js/photos.js) and sent,
// made smaller, to Claude together as one meal. If Claude cannot tell, they wait in the form for 加入這一餐.
async function estimateMealPhotos(files) {
  files = [...(files || [])];
  if (!files.length || !sample || photoBusy) return;
  photoBusy = true;
  const st = $("photostatus"), msg = $("photomsg"), prev = $("photoprev"), pn = $("photoprev-n");
  const type = $("m-type").value, time = $("m-time").value || hhmm(new Date()), day = cur, hint = $("m-food").value.trim();
  const take = files.slice(0, photoMax), n = take.length;
  st.hidden = false; $("photo-del").hidden = true; lastPhotoMeal = null; msg.textContent = "整理照片…";
  if (prev.src.startsWith("blob:") && ![...photoUrls.values()].includes(prev.src)) URL.revokeObjectURL(prev.src);
  prev.src = URL.createObjectURL(take[0]); pn.hidden = n < 2; pn.textContent = "+" + (n - 1);
  const got = await pickMealPhotos(take, photoMax, $("m-pic-msg"), false);
  if (files.length > n) { const pm = $("m-pic-msg"); pm.hidden = false; pm.textContent = "一次最多估算 " + photoMax + " 張，用了前 " + n + " 張"; }
  const keep = (why) => { // Claude could not add the meal: the photos wait for 加入這一餐
    if (got.length && day === cur) { pendingPhotos.push(...got.slice(0, MEAL_PHOTOS_MAX - pendingPhotos.length)); paintPendingPhoto(); }
    msg.textContent = why + (got.length && day === cur ? "。照片先留在下面，自己輸入吃了什麼後按「加入這一餐」會一起存" : "");
  };
  try {
    msg.textContent = n > 1 ? "Claude 正在看這 " + n + " 張照片…" : "Claude 正在看這餐…";
    const blobs = [];
    for (const f of take) { try { blobs.push(await shrink(f)); } catch (e) { blobs.push(f); } }
    const prompt = (n > 1 ? PHOTO_PROMPT.replace("這張照片是使用者的一餐。", "這 " + n + " 張照片是使用者同一餐的不同道菜或不同角度，合起來算一份；同一樣食物出現在好幾張照片裡只算一次。") : PHOTO_PROMPT)
      + (hint ? "\n使用者補充說明：" + hint : "") + aiLangNote(uiLang);
    const r = await askAI(prompt, { images: blobs }, (n > 1 ? "這 " + n + " 張餐點照片" : "這張餐點照片") + "（先縮小）" + (hint ? "和你的補充說明" : ""));
    if (!r || r.is_food === false || !r.food) { keep("照片裡好像沒有食物，換一張再試，或直接用文字記錄"); return; }
    if (day !== cur) { msg.textContent = "已切換到別天，這次結果沒有加入"; return; }
    const meal = { type, time, food: String(r.food).slice(0, 300), feel: $("m-feel").value.trim(), fromPhoto: true,
      nut: { kcal: toNum(r.kcal), protein: toNum(r.protein_g), carbs: toNum(r.carbs_g), fat: toNum(r.fat_g), fiber: toNum(r.fiber_g), sodium: toNum(r.sodium_mg), basis: String(r.assumption || "").slice(0, 80) } };
    if (got.length) setMealPhotos(meal, got.map((p) => p.id));
    draft.meals.push(meal); lastPhotoMeal = meal;
    $("m-food").value = ""; $("m-feel").value = "";
    markDirty(); paintMeals();
    msg.textContent = "已加入" + type + "：約 " + meal.nut.kcal + " 大卡" + (got.length ? "，照片貼進美食手帳" : "") + "。份量不對的話，可以刪掉後用文字重新描述";
    $("photo-del").hidden = false;
    saveDraft();
  } catch (e) {
    keep(aiErrText(e, "估算失敗，請檢查網路後再試一次"));
  } finally { photoBusy = false; }
}
$("m-photo").addEventListener("change", () => { const fs = [...($("m-photo").files || [])]; $("m-photo").value = ""; estimateMealPhotos(fs); });
// 🗑 刪除這一餐: takes back the meal 拍照估算 just added (復原 brings it back, photos included: photoSweep waits).
$("photo-del").addEventListener("click", () => {
  const m = lastPhotoMeal; lastPhotoMeal = null; $("photostatus").hidden = true;
  if (!m || !draft.meals.includes(m)) return;
  undoable("已刪除剛加的" + (m.type || "餐點"), () => { const i = draft.meals.indexOf(m); if (i >= 0) draft.meals.splice(i, 1); paintMeals(); });
  $("m-photo-l").focus();
});
async function initPhoto() {
  if (!sample || !sample.limits) return;
  try {
    const lim = await sample.limits();
    if (lim && lim.images) {
      photoAI = true; $("m-photo-l").hidden = false; $("ib-photo-l").hidden = false;
      if (lim.images.mediaTypes && lim.images.mediaTypes.length) $("m-photo").accept = $("m-pic-in").accept = "image/*," + lim.images.mediaTypes.join(",");
      const most = [lim.images.maxCount, lim.images.maxImages, lim.images.max].find((x) => Number.isInteger(x) && x > 0);
      if (most) photoMax = Math.min(MEAL_PHOTOS_MAX, most);
      paintPendingPhoto();
    }
  } catch (e) { reportError("sampleLimits", e); }
}

// ---------- water ----------
const waterGoal = () => (profile && profile.waterGoal) || 8;
const sleepGoal = () => (profile && profile.sleepGoal) || 7;
const weeklyGoal = () => (profile && profile.weeklyWorkouts) || 3; // days with exercise per week (Mon–Sun)
function sleepDebt(end) { return sleepDebtOf(days, end, sleepGoal() * 60); } // js/lib/stats.js
const proteinGoal = () => (profile && profile.proteinGoal) || null;
const nowHM = () => { const n = new Date(); return pad(n.getHours()) + ":" + pad(n.getMinutes()); };
function paintWater() {
  const w = draft.water || 0, goal = waterGoal();
  $("water").textContent = w; $("waterml").textContent = "／" + goal + " 杯（約 " + (w * 250) + " ml）";
  const bar = $("wbar"); bar.style.width = Math.min(100, Math.round(w / goal * 100)) + "%"; bar.classList.toggle("met", w >= goal);
  const times = draft.waterTimes || [], last = times[times.length - 1];
  let meta = w >= goal ? "今天的目標達成了 👍" : "還差 " + (goal - w) + " 杯";
  if (last && cur === ymd(new Date())) {
    const [h, m] = last.split(":").map(Number), n = new Date(), diff = n.getHours() * 60 + n.getMinutes() - (h * 60 + m);
    if (diff >= 0) meta += " · 上次喝水 " + last + (diff >= 60 ? "（" + Math.floor(diff / 60) + " 小時 " + (diff % 60) + " 分前）" : "（" + diff + " 分前）");
  } else if (last) meta += " · 最後一杯 " + last;
  $("wmeta").textContent = meta;
  paintNudge();
}
// Pace the goal evenly between 08:00 and 22:00; nudge when at least one cup behind.
function paintNudge() {
  const box = $("water-nudge"), today = ymd(new Date());
  if (cur !== today || !ready) { box.hidden = true; return; }
  const n = new Date(), mins = n.getHours() * 60 + n.getMinutes(), goal = waterGoal(), w = draft.water || 0;
  const expected = mins < 480 ? 0 : Math.min(goal, Math.floor(goal * (mins - 480) / 840) + 1);
  const behind = expected - w;
  box.hidden = !(behind >= 1 && w < goal && mins < 23 * 60);
  if (!box.hidden) $("water-nudge-t").textContent = "💧 今天喝了 " + w + " 杯，這個時間大約該喝到 " + expected + " 杯，現在喝一杯吧";
}
setInterval(() => { if (!$("view-day").hidden) paintWater(); }, 5 * 60 * 1000);
$("w-plus").addEventListener("click", () => {
  draft.water = Math.min(30, (draft.water || 0) + 1);
  if (cur === ymd(new Date())) (draft.waterTimes || (draft.waterTimes = [])).push(nowHM());
  markDirty(); paintWater();
});
$("w-minus").addEventListener("click", () => {
  draft.water = Math.max(0, (draft.water || 0) - 1);
  if (draft.waterTimes && draft.waterTimes.length > draft.water) draft.waterTimes.pop();
  markDirty(); paintWater();
});
let pendingWater = false;
async function drinkOne() {
  if (trialRefuse()) return;
  if (!ready) { pendingWater = true; $("savemsg").textContent = "讀取紀錄後會記一杯水…"; return; }
  const today = ymd(new Date());
  if (cur !== today) {
    if (dirty && !(await flushSave())) { $("savemsg").textContent = "目前這天的變更存不起來，請稍後再記錄喝水"; return; }
    cur = today; paintDate(); loadDraft();
  }
  draft.water = Math.min(30, (draft.water || 0) + 1);
  (draft.waterTimes || (draft.waterTimes = [])).push(nowHM());
  markDirty(); paintWater();
  if (await saveDraft()) $("savemsg").textContent = "💧 已記錄一杯水（今天第 " + draft.water + " 杯）";
}
$("water-nudge-b").addEventListener("click", () => drinkOne());

