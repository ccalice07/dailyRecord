// 健康日誌 — 美食手帳: meal photos kept only on this phone (IndexedDB), and the sticker notebook page.
// A meal holds just photo ids, { photos: ["p…"], photo: first } (js/lib/notebook.js); the picture never syncs, never goes to a backup or to AI.
// Helpers from js/lib/notebook.js: isPhotoId, newPhotoId, notebookItems, dayKcal, ringPct, weekOf.

// ---------- storage ----------
const PHOTO_DB = "dailyRecord.photos";
let photoDbP = null, photoOk = true;
function photoDb() {
  if (!photoDbP) photoDbP = new Promise((res, rej) => {
    try {
      const rq = indexedDB.open(PHOTO_DB, 1);
      rq.onupgradeneeded = () => { const s = rq.result.createObjectStore("photos", { keyPath: "id" }); s.createIndex("day", "day"); };
      rq.onsuccess = () => res(rq.result);
      rq.onerror = () => rej(rq.error || new Error("indexedDB"));
      rq.onblocked = () => rej(new Error("indexedDB blocked"));
    } catch (e) { rej(e); }
  }).catch((e) => { photoOk = false; photoDbP = null; throw e; });
  return photoDbP;
}
async function photoTx(mode, fn) {
  const db = await photoDb();
  return new Promise((res, rej) => {
    const tx = db.transaction("photos", mode), st = tx.objectStore("photos"); let out;
    const rq = fn(st); if (rq) rq.onsuccess = () => { out = rq.result; };
    tx.oncomplete = () => res(out); tx.onerror = tx.onabort = () => rej(tx.error || new Error("photo tx"));
  });
}
const photoUrls = new Map(); // id → object URL, so a picture is decoded once per visit
async function photoPut(blob, day) { const id = newPhotoId(); await photoTx("readwrite", (s) => s.put({ id, day, blob, at: Date.now() })); return id; }
async function photoGet(id) { const r = await photoTx("readonly", (s) => s.get(id)); return r ? r.blob : null; }
async function photoDel(id) { const u = photoUrls.get(id); if (u) { URL.revokeObjectURL(u); photoUrls.delete(id); } await photoTx("readwrite", (s) => s.delete(id)); }
async function photoClear() { photoUrls.forEach((u) => URL.revokeObjectURL(u)); photoUrls.clear(); try { await photoTx("readwrite", (s) => s.clear()); } catch (e) { /* no store: nothing to clear */ } }
async function photoList() { return (await photoTx("readonly", (s) => s.getAll())) || []; }
async function photoUrl(id) {
  if (photoUrls.has(id)) return photoUrls.get(id);
  let b = null; try { b = await photoGet(id); } catch (e) { return null; }
  if (!b) return null;
  const u = URL.createObjectURL(b); photoUrls.set(id, u); return u;
}
// Square middle crop, 720 px, JPEG: about 50–90 KB a photo (decodeImage is in js/food.js).
async function photoSquare(file, size = 720) {
  const { img, w, h } = await decodeImage(file), s = Math.min(w, h), out = Math.min(size, s);
  const c = document.createElement("canvas"); c.width = c.height = out;
  c.getContext("2d").drawImage(img, (w - s) / 2, (h - s) / 2, s, s, 0, 0, out, out);
  return await new Promise((res, rej) => c.toBlob((b) => b ? res(b) : rej(new Error("toBlob")), "image/jpeg", 0.8));
}
// Photos no meal points to any more (a meal deleted, a day wiped on another device). Only days that are loaded
// are judged: in synced mode older days than the latest DAY_LIMIT are not in `days`.
async function photoSweep() {
  if (DEMO) return;
  try {
    const used = new Set(), keep = (m) => { mealPhotos(m).forEach((id) => used.add(id)); if (m.photo) used.add(m.photo); };
    days.forEach((r) => (r.meals || []).forEach(keep)); (draft.meals || []).forEach(keep);
    pendingPhotos.forEach((p) => used.add(p.id));
    const keys = days.sortedKeys(), oldest = mode === "db" ? keys[0] || "9999" : "0000";
    for (const p of await photoList()) if (!used.has(p.id) && p.day >= oldest && Date.now() - p.at > 60000) await photoDel(p.id);
  } catch (e) { if (photoOk) reportError("photoSweep", e); }
}

// ---------- 飲食: 「📷 加照片」 attaches photos (one or several at once) to the next meal added ----------
let pendingPhotos = []; // [{ id, url }] waiting for 「加入這一餐」
async function pickMealPhoto(file) {
  try {
    const blob = await photoSquare(file), id = await photoPut(blob, cur);
    return { id, url: await photoUrl(id) };
  } catch (e) { if (photoOk) reportError("mealPhoto", e); return null; }
}
// Turns the chosen files into stored photos, at most `room` of them, telling `msg` how it went.
async function pickMealPhotos(files, room, msg, tip = true) {
  files = [...(files || [])]; msg.hidden = true;
  if (!files.length) return [];
  const take = files.slice(0, Math.max(0, room)), out = [];
  for (let i = 0; i < take.length; i++) {
    if (take.length > 1) { msg.hidden = false; msg.textContent = "處理照片 " + (i + 1) + "/" + take.length + "…"; }
    const p = await pickMealPhoto(take[i]); if (p) out.push(p);
    if (!p && !photoOk) break;
  }
  const bad = take.length - out.length, notes = [];
  if (!photoOk && !out.length) notes.push("這個瀏覽器不能存照片（可能是無痕模式），文字照樣可以記錄");
  else if (bad) notes.push(bad + " 張照片讀不出來，換一張再試");
  if (files.length > take.length) notes.push("一餐最多 " + MEAL_PHOTOS_MAX + " 張，" + (take.length ? "已加入前 " + take.length + " 張" : "已經滿了"));
  // Some in-app browsers (the Claude app on iPhone among them, it seems) ignore `multiple` and return after one tap.
  // The first time a fresh pick brings back just one photo, say how to add the rest. Shown once per browser.
  if (tip && files.length === 1 && out.length === 1 && room === MEAL_PHOTOS_MAX && !notes.length) {
    let seen = true; try { seen = localStorage.getItem("dailyRecord.multiPicTip") === "1"; localStorage.setItem("dailyRecord.multiPicTip", "1"); } catch (e) { /* no storage: skip the tip */ }
    if (!seen) notes.push("這裡一次只能選一張的話，再按一次「🖼️ 加入多張照片」繼續加；用 Safari 打開可以一次選多張");
  }
  msg.hidden = !notes.length; msg.textContent = notes.join("；");
  return out;
}
// A row of small photos, each with ✕. onRemove(i) is called with the photo's place in the list.
function photoChips(list, onRemove) {
  return list.map((p, i) => {
    const im = elt("img", { alt: "第 " + (i + 1) + " 張照片" }); if (p.url) im.src = p.url;
    else photoUrl(p.id).then((u) => { if (u) im.src = u; });
    const x = elt("button", { type: "button", className: "m-pics-x", "aria-label": "不要第 " + (i + 1) + " 張" }, "✕");
    x.addEventListener("click", () => onRemove(i));
    return elt("span", { className: "m-pics-it" }, im, x);
  });
}
function paintPendingPhoto() {
  const n = pendingPhotos.length;
  $("m-pic").hidden = !n; $("m-pic-n").textContent = "已選 " + n + " 張";
  $("m-pic-list").replaceChildren(...photoChips(pendingPhotos, (i) => {
    const [p] = pendingPhotos.splice(i, 1); photoDel(p.id).catch(() => {}); paintPendingPhoto();
    ($("m-pic-list").querySelector(".m-pics-x") || $("m-pic-l")).focus();
  }));
  $("m-pic-l").hidden = n >= MEAL_PHOTOS_MAX;
  $("m-pic-l").firstChild.textContent = n ? "🖼️ 再加照片" : "🖼️ 加入多張照片";
  $("m-pic-sub").textContent = n ? "還可以加 " + (MEAL_PHOTOS_MAX - n) + " 張"
    : photoAI ? "一次選幾張，Claude 當成同一餐一起估算（最多 " + photoMax + " 張）" : "照片會貼進美食手帳，吃了什麼請自己輸入（最多 " + MEAL_PHOTOS_MAX + " 張）";
}
// 加入多張照片: with Claude (photoAI, js/food.js) a fresh pick is estimated as one meal; otherwise, or when photos
// are already waiting, they wait for 加入這一餐.
$("m-pic-in").addEventListener("change", async () => {
  const fs = [...($("m-pic-in").files || [])]; $("m-pic-in").value = "";
  if (photoAI && !pendingPhotos.length) { estimateMealPhotos(fs); return; }
  const got = await pickMealPhotos(fs, MEAL_PHOTOS_MAX - pendingPhotos.length, $("m-pic-msg")); if (!got.length) return;
  pendingPhotos.push(...got); paintPendingPhoto();
  if (!$("m-food").value.trim()) $("m-food").focus();
});
// js/food.js m-add calls this for the meal it is adding.
function takePendingPhoto(meal) {
  if (!pendingPhotos.length) return;
  setMealPhotos(meal, pendingPhotos.map((p) => p.id)); pendingPhotos = []; paintPendingPhoto();
}
// Writes a meal's photo list: photos, photo = the first (older versions of the app read only that), and keeps
// 美食手帳 spots of the photos that stay. `before` is the old list, for moving the spots along.
function setMealPhotos(m, ids, before) {
  const old = before || mealPhotos(m), spot = (id) => { const k = old.indexOf(id); return k < 0 ? null : photoPos(m, k); };
  const spots = ids.map(spot);
  delete m.photos; delete m.photo; delete m.np;
  if (!ids.length) return; // the emoji sticker keeps nx/ny
  delete m.nx; delete m.ny;
  m.photos = ids.slice(0, MEAL_PHOTOS_MAX); m.photo = m.photos[0];
  if (spots[0]) { m.nx = spots[0].x; m.ny = spots[0].y; }
  const np = spots.slice(1, m.photos.length); if (np.some(Boolean)) m.np = np;
}
// The round thumbnail in a meal row (js/food.js paintMeals).
function mealThumb(m) {
  const ps = mealPhotos(m), t = elt("span", { className: "meal-pic" }, ps.length > 1 ? elt("b", { className: "meal-pic-n" }, "+" + (ps.length - 1)) : "");
  t.setAttribute("aria-hidden", "true");
  photoUrl(ps[0]).then((u) => { if (u) t.style.backgroundImage = "url(" + JSON.stringify(u) + ")"; else t.classList.add("away"); });
  return t;
}

// ---------- 美食手帳 page ----------
// The day shown is always `cur` (goto in js/day.js), so every change goes into `draft` and saves like any other edit.
// Free layout in paper units (js/lib/notebook.js: the paper is NB_W = 1000 wide): meals keep nx/ny, the day's
// draft.nb holds notes, small stickers (deco) and pen strokes (ink).
const nbWeekName = ["一", "二", "三", "四", "五", "六", "日"];
let nbDay = null, nbTool = null, nbInkColor = INK_COLORS[0], nbInkW = 6, nbSel = null;
function kcalGoal() { return (profile && profile.kcalGoal) || 0; }
const nbData = () => { draft.nb = draft.nb || {}; ["notes", "deco", "ink"].forEach((k) => { draft.nb[k] = draft.nb[k] || []; }); return draft.nb; };
const nbUid = () => Date.now().toString(36).slice(-6) + Math.floor(Math.random() * 1e6).toString(36);
const nbScale = () => ($("nb-board").clientWidth || 300) / NB_W; // px per paper unit
function nbRing(pct, label, sel) {
  const r = 15, c = 2 * Math.PI * r, svg = svgEl("svg", { viewBox: "0 0 36 36", "aria-hidden": "true", class: "nb-ring" });
  svg.appendChild(svgEl("circle", { cx: 18, cy: 18, r, class: "nb-ring-bg" }));
  if (pct > 0) svg.appendChild(svgEl("circle", { cx: 18, cy: 18, r, class: "nb-ring-fg", "stroke-dasharray": (c * pct).toFixed(1) + " " + c.toFixed(1), transform: "rotate(-90 18 18)" }));
  const t = svgEl("text", { x: 18, y: 22.5, "text-anchor": "middle", class: "nb-ring-t" + (sel ? " sel" : "") }); t.textContent = label; svg.appendChild(t);
  return svg;
}
async function nbGo(d) { if (d === cur) { renderNotebook(); return; } await goto(d); nbDay = cur; renderNotebook(); }
function renderNotebook() {
  const today = ymd(new Date());
  nbDay = cur;
  const goal = kcalGoal(), week = weekOf(nbDay), mealsOf = (d) => d === cur ? (draft.meals || []) : ((days.get(d) || {}).meals || []);
  $("nb-week").replaceChildren(...week.map((d, i) => {
    const ms = mealsOf(d), k = dayKcal(ms), sel = d === nbDay, fut = d > today;
    const b = elt("button", { type: "button", className: "nb-day" + (sel ? " sel" : "") + (d === today ? " today" : "") });
    b.dataset.d = d; b.disabled = fut; b.setAttribute("aria-pressed", String(sel));
    b.append(elt("span", { className: "nb-wd" }, nbWeekName[i]), nbRing(ringPct(k, goal, ms.length > 0), String(parse(d).getDate()), sel),
      elt("span", { className: "sr-only" }, "，" + (parse(d).getMonth() + 1) + " 月 " + parse(d).getDate() + " 日" + (ms.length ? "，" + ms.length + " 餐" + (k ? " " + k + " 大卡" : "") : "，沒有記錄")));
    b.addEventListener("click", () => nbGo(d));
    return b;
  }));
  $("nb-next").disabled = week[6] >= today;
  const dt = parse(nbDay), k = dayKcal(draft.meals);
  $("nb-date").textContent = (dt.getMonth() + 1) + " 月 " + dt.getDate() + " 日 " + WEEK[dt.getDay()];
  $("nb-kcal").replaceChildren(elt("b", {}, String(k)), goal ? elt("span", { className: "nb-goal" }, " / " + goal) : "", elt("small", {}, " kcal"));
  paintNbTools(); paintBoard();
  photoList().then((all) => {
    const inWeek = new Set(week), weekN = all.filter((x) => inWeek.has(x.day)).length;
    $("nb-count").textContent = "已收集 " + all.length + " 張美食貼紙 · 這週 " + weekN + " 張";
  }, () => { $("nb-count").textContent = "這個瀏覽器不能存照片，手帳先用文字貼紙"; });
}
// ----- the board -----
function paintBoard() {
  const board = $("nb-board"), s = nbScale(), items = notebookItems(draft.meals), nb = draft.nb || {}, kids = [];
  let bottom = 0;
  const place = (el, x, y) => { el.style.left = (x / 10) + "%"; el.style.top = Math.round(y * s) + "px"; };
  items.forEach((it, i) => {
    const sp = it.pos || defaultSpot(i), el = nbSticker(it, i);
    place(el, sp.x, sp.y); bottom = Math.max(bottom, sp.y + 640); kids.push(el);
    el.dataset.id = "m" + it.idx + "-" + it.pi;
    nbDraggable(el, { get: () => sp, w: NB_STICKER, set: (x, y) => nbSetSpot(draft.meals[it.idx], it.pi, x, y), tap: () => openNbBig(it, el) });
  });
  (nb.notes || []).forEach((n) => {
    const el = elt("button", { type: "button", className: "nb-note c-" + (n.c || "y") }, elt("span", { className: "nb-note-t" }, n.t || "（空白便條）"));
    el.dataset.id = n.id; place(el, n.x, n.y); bottom = Math.max(bottom, n.y + 260); kids.push(el);
    nbDraggable(el, { get: () => n, w: 200, set: (x, y) => { n.x = x; n.y = y; }, tap: () => openNote(n) });
  });
  (nb.deco || []).forEach((d) => {
    const el = elt("button", { type: "button", className: "nb-deco" + (nbSel === d.id ? " sel" : "") }, elt("span", { "aria-hidden": "true" }, d.e), elt("span", { className: "sr-only" }, "小貼紙 " + d.e));
    el.dataset.id = d.id; place(el, d.x, d.y); bottom = Math.max(bottom, d.y + 160); kids.push(el);
    if (nbSel === d.id) {
      const x = elt("span", { className: "nb-deco-x", role: "button", tabIndex: 0, "aria-label": "刪除這個小貼紙" }, "✕");
      const del = (e) => { e.stopPropagation(); removeNbItem("deco", d, "已刪除小貼紙"); };
      x.addEventListener("click", del); x.addEventListener("pointerdown", (e) => e.stopPropagation());
      x.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") del(e); });
      el.appendChild(x);
    }
    nbDraggable(el, { get: () => d, w: 130, set: (x, y) => { d.x = x; d.y = y; }, tap: () => { nbSel = nbSel === d.id ? null : d.id; paintBoard(); focusNb(d.id); } });
  });
  (nb.ink || []).forEach((st) => { const ys = st.p.split(" ").map((q) => +q.split(",")[1]); bottom = Math.max(bottom, Math.max(...ys) + 60); });
  const H = Math.max(900, bottom + 120 + (nbTool === "pen" ? 300 : 0));
  board.style.height = Math.round(H * s) + "px";
  const svg = svgEl("svg", { viewBox: "0 0 " + NB_W + " " + H, class: "nb-ink", "aria-hidden": "true", preserveAspectRatio: "none" });
  (nb.ink || []).forEach((st) => svg.appendChild(svgEl("path", { d: inkPath(st.p), stroke: st.c, "stroke-width": st.w, fill: "none", "stroke-linecap": "round", "stroke-linejoin": "round" })));
  board.dataset.h = H;
  if (!items.length && !(nb.notes || []).length && !(nb.deco || []).length && !(nb.ink || []).length) {
    const go = elt("button", { type: "button", className: "btn primary", id: "nb-shoot" }, "📷 拍照記下");
    go.addEventListener("click", () => { show("food"); setTimeout(() => $("m-pic-in").click(), 50); });
    kids.push(elt("div", { className: "nb-empty" }, elt("p", {}, cur === ymd(new Date()) ? "今天還沒有貼紙，拍一張吧！也可以用上面的工具寫字、貼貼紙、畫畫。" : "這天沒有飲食記錄，可以用上面的工具寫字、貼貼紙、畫畫。"), go));
  }
  board.replaceChildren(svg, ...kids);
  board.classList.toggle("pen", nbTool === "pen");
}
function focusNb(id) { const el = document.querySelector('#nb-board [data-id="' + id + '"]'); if (el) el.focus({ preventScroll: true }); }
// Moves photo pi of meal m: the first photo (or a meal without photos) in nx/ny, the others in np[pi-1].
function nbSetSpot(m, pi, x, y) {
  if (!m) return;
  if (!pi) { m.nx = x; m.ny = y; return; }
  const np = Array.isArray(m.np) ? m.np : [], n = mealPhotos(m).length - 1;
  while (np.length < n) np.push(null);
  np[pi - 1] = { x, y }; m.np = np.slice(0, n);
}
function nbSticker(it, i) {
  const b = elt("button", { type: "button", className: "nb-st " + (i % 2 ? "r" : "l") });
  const pic = elt("span", { className: "nb-pic" }, elt("span", { className: "nb-emoji" }, it.emoji));
  pic.setAttribute("aria-hidden", "true");
  if (it.photo) photoUrl(it.photo).then((u) => {
    if (u) { const im = elt("img", { alt: "", draggable: false }); im.src = u; pic.replaceChildren(im); pic.classList.add("ph"); }
    else { pic.classList.add("away"); b.dataset.away = "1"; }
  });
  const nth = it.count > 1 ? " " + (it.pi + 1) + "/" + it.count : "";
  b.append(pic, elt("span", { className: "nb-name" }, it.short || it.name, nth ? elt("small", { className: "nb-nth" }, nth) : ""),
    elt("span", { className: "nb-k" }, it.kcal != null ? it.kcal + " kcal" : it.type),
    elt("span", { className: "sr-only" }, "：" + it.name + (nth ? "，第 " + (it.pi + 1) + " 張，共 " + it.count + " 張" : "")));
  return b;
}
// Saves after a move or edit, keeps the item focused.
function nbChanged(focusId) { markDirty(); paintBoard(); if (focusId) focusNb(focusId); }
// Dragging. Touch: hold 250 ms to pick an item up, so a swipe still scrolls the page. Mouse/pen: drag at once.
// Arrow keys move a focused item by 20 units. A press without a move is a tap.
function nbDraggable(el, o) {
  let st = null;
  const end = () => { if (st && st.timer) clearTimeout(st.timer); document.removeEventListener("touchmove", block, { passive: false }); el.classList.remove("lift"); st = null; };
  const block = (e) => { if (st && st.lifted) e.preventDefault(); };
  el.addEventListener("pointerdown", (e) => {
    if (nbTool === "pen" || e.button > 0) return;
    const p = o.get();
    st = { id: e.pointerId, sx: e.clientX, sy: e.clientY, x0: p.x, y0: p.y, lifted: e.pointerType !== "touch", moved: false };
    if (e.pointerType === "touch") {
      document.addEventListener("touchmove", block, { passive: false });
      st.timer = setTimeout(() => { if (!st) return; st.lifted = true; el.classList.add("lift"); try { el.setPointerCapture(st.id); } catch (er) { /* gone */ } if (navigator.vibrate) navigator.vibrate(10); }, 250);
    } else { try { el.setPointerCapture(e.pointerId); } catch (er) { /* gone */ } }
  });
  el.addEventListener("pointermove", (e) => {
    if (!st || e.pointerId !== st.id) return;
    const dx = e.clientX - st.sx, dy = e.clientY - st.sy;
    if (!st.lifted) { if (Math.hypot(dx, dy) > 8) end(); return; } // a swipe: let the page scroll
    if (!st.moved && Math.hypot(dx, dy) < 4) return;
    st.moved = true; el.classList.add("lift");
    const s = nbScale(), c = clampSpot(st.x0 + dx / s, st.y0 + dy / s, o.w);
    el.style.left = (c.x / 10) + "%"; el.style.top = Math.round(c.y * s) + "px"; st.cx = c.x; st.cy = c.y;
  });
  el.addEventListener("pointerup", (e) => {
    if (!st || e.pointerId !== st.id) return;
    const moved = st.moved, cx = st.cx, cy = st.cy; end();
    if (moved) { o.set(cx, cy); nbChanged(el.dataset.id); }
    else o.tap();
  });
  el.addEventListener("pointercancel", end);
  el.addEventListener("click", (e) => { if (e.detail === 0) o.tap(); }); // keyboard Enter/Space
  el.addEventListener("contextmenu", (e) => e.preventDefault());
  el.addEventListener("keydown", (e) => {
    const d = { ArrowLeft: [-20, 0], ArrowRight: [20, 0], ArrowUp: [0, -20], ArrowDown: [0, 20] }[e.key];
    if (!d) return; e.preventDefault();
    const p = o.get(), c = clampSpot(p.x + d[0], p.y + d[1], o.w); o.set(c.x, c.y);
    const s = nbScale(); el.style.left = (c.x / 10) + "%"; el.style.top = Math.round(c.y * s) + "px";
    clearTimeout(el._kt); el._kt = setTimeout(() => nbChanged(el.dataset.id), 400);
  });
}
// A new item goes in the middle of what is on screen.
function nbVisibleSpot(w) {
  const r = $("nb-board").getBoundingClientRect(), s = nbScale();
  const y = (Math.min(Math.max(innerHeight / 2 - r.top, 40), r.height - 40)) / s;
  return clampSpot(NB_W / 2 - w / 2 + (Math.random() * 80 - 40), y - 60, w);
}
function removeNbItem(kind, item, text) {
  if (trialRefuse()) return;
  const list = nbData()[kind], i = list.indexOf(item); if (i < 0) return;
  nbSel = null;
  undoable(text, () => { const l = nbData()[kind], j = l.indexOf(item); if (j >= 0) l.splice(j, 1); paintBoard(); });
}
// ----- tools -----
function paintNbTools() {
  const pen = nbTool === "pen";
  $("nb-tools").hidden = pen; $("nb-pentools").hidden = !pen; $("nb-decos").hidden = nbTool !== "deco";
  $("nb-t-deco").setAttribute("aria-expanded", String(nbTool === "deco"));
  document.querySelectorAll("#nb-pentools [data-ink]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.ink === nbInkColor)));
  document.querySelectorAll("#nb-pentools [data-w]").forEach((b) => b.setAttribute("aria-pressed", String(+b.dataset.w === nbInkW)));
  $("nb-undo-ink").disabled = !((draft.nb || {}).ink || []).length;
  $("nb-clear-ink").disabled = $("nb-undo-ink").disabled;
}
$("nb-decos").replaceChildren(...DECOS.map((e) => { const b = elt("button", { type: "button", className: "nb-deco-pick" }, e); b.dataset.e = e; return b; }));
$("nb-decos").addEventListener("click", (e) => {
  const b = e.target.closest("[data-e]"); if (!b || trialRefuse()) return;
  const sp = nbVisibleSpot(130), d = { id: "d" + nbUid(), x: sp.x, y: sp.y, e: b.dataset.e };
  nbData().deco.push(d); nbSel = null; nbChanged(d.id);
});
$("nb-t-deco").addEventListener("click", () => { nbTool = nbTool === "deco" ? null : "deco"; paintNbTools(); });
$("nb-t-note").addEventListener("click", () => {
  if (trialRefuse()) return;
  const sp = nbVisibleSpot(200), n = { id: "n" + nbUid(), x: sp.x, y: sp.y, t: "", c: "y" };
  nbData().notes.push(n); nbTool = null; markDirty(); paintNbTools(); paintBoard(); openNote(n, true);
});
$("nb-t-pen").addEventListener("click", () => { nbTool = "pen"; nbSel = null; paintNbTools(); paintBoard(); $("nb-pen-done").focus(); });
$("nb-pen-done").addEventListener("click", () => { nbTool = null; paintNbTools(); paintBoard(); $("nb-t-pen").focus(); });
$("nb-pentools").addEventListener("click", (e) => {
  const c = e.target.closest("[data-ink]"), w = e.target.closest("[data-w]");
  if (c) nbInkColor = c.dataset.ink; if (w) nbInkW = +w.dataset.w;
  if (c || w) paintNbTools();
});
$("nb-undo-ink").addEventListener("click", () => { const ink = nbData().ink; if (ink.length) { ink.pop(); nbChanged(); paintNbTools(); } });
$("nb-clear-ink").addEventListener("click", () => {
  const ink = nbData().ink; if (!ink.length) return;
  undoable("已清除筆跡", () => { nbData().ink = []; paintBoard(); paintNbTools(); });
});
$("nb-t-reset").addEventListener("click", () => {
  if (!(draft.meals || []).some((m) => m.nx != null)) return;
  undoable("已重新排列貼紙", () => { draft.meals.forEach((m) => { delete m.nx; delete m.ny; delete m.np; }); paintBoard(); });
});
// Pen: draws on the board while nbTool is "pen" (the board has touch-action: none then).
{
  let stroke = null;
  const board = $("nb-board");
  const at = (e) => { const r = board.getBoundingClientRect(), s = nbScale(); return [(e.clientX - r.left) / s, (e.clientY - r.top) / s]; };
  board.addEventListener("pointerdown", (e) => {
    if (nbTool !== "pen" || trialRefuse()) return;
    e.preventDefault(); try { board.setPointerCapture(e.pointerId); } catch (er) { /* gone */ }
    const svg = board.querySelector(".nb-ink");
    stroke = { id: e.pointerId, pts: [at(e)], path: svgEl("path", { stroke: nbInkColor, "stroke-width": nbInkW, fill: "none", "stroke-linecap": "round", "stroke-linejoin": "round" }) };
    svg.appendChild(stroke.path);
  });
  board.addEventListener("pointermove", (e) => {
    if (!stroke || e.pointerId !== stroke.id) return;
    stroke.pts.push(at(e)); stroke.path.setAttribute("d", inkPath(inkStr(simplify(stroke.pts))));
  });
  const finish = (e) => {
    if (!stroke || e.pointerId !== stroke.id) return;
    const pts = simplify(stroke.pts); stroke = null;
    const nb = nbData(), add = { id: "k" + nbUid(), c: nbInkColor, w: nbInkW, p: inkStr(pts) };
    if (inkBytes(nb.ink) + add.p.length + 30 > NB_INK_MAX) { toast("這頁畫滿了，先清掉一些筆跡再畫"); paintBoard(); return; }
    nb.ink.push(add); nbChanged(); paintNbTools();
  };
  board.addEventListener("pointerup", finish); board.addEventListener("pointercancel", finish);
}
// ----- note editor -----
let nbNote = null, nbNoteNew = false;
function openNote(n, isNew) {
  nbNote = n; nbNoteNew = !!isNew;
  $("nbnote-t").value = n.t || ""; paintNoteColors();
  $("nbnote").hidden = false; armBack(); $("nbnote-t").focus();
}
function paintNoteColors() { document.querySelectorAll("#nbnote [data-c]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.c === (nbNote.c || "y")))); }
document.querySelectorAll("#nbnote [data-c]").forEach((b) => b.addEventListener("click", () => { nbNote.c = b.dataset.c; paintNoteColors(); }));
function closeNote(save) {
  const n = nbNote; if (!n) return;
  $("nbnote").hidden = true; nbNote = null;
  const t = $("nbnote-t").value.trim().slice(0, NB_NOTE_MAX);
  if (save && !trialRefuse()) {
    if (!t && nbNoteNew) { const l = nbData().notes, i = l.indexOf(n); if (i >= 0) l.splice(i, 1); nbChanged(); return; }
    n.t = t; nbChanged(n.id);
  } else if (nbNoteNew) { const l = nbData().notes, i = l.indexOf(n); if (i >= 0) l.splice(i, 1); nbChanged(); }
  else { paintBoard(); focusNb(n.id); }
}
$("nbnote-ok").addEventListener("click", () => closeNote(true));
$("nbnote-del").addEventListener("click", () => { const n = nbNote; $("nbnote").hidden = true; nbNote = null; if (nbNoteNew) { const l = nbData().notes, i = l.indexOf(n); if (i >= 0) l.splice(i, 1); nbChanged(); } else removeNbItem("notes", n, "已刪除便條"); });
$("nbnote").addEventListener("keydown", (e) => { if (e.key === "Escape") closeNote(true); });
// ----- big view of a meal sticker -----
let nbFrom = null;
let nbBig = null; // { it, pi } shown in the big view
function paintNbBig() {
  const { it, pi } = nbBig, pic = $("nbbig-pic"), photo = it.photos[pi] || null, n = it.photos.length;
  $("nbbig-h").textContent = it.name;
  $("nbbig-meta").textContent = [it.type, it.time, it.kcal != null ? "約 " + it.kcal + " 大卡" : ""].filter(Boolean).join(" · ");
  pic.replaceChildren(elt("span", { className: "nb-emoji" }, it.emoji)); pic.className = "nbbig-pic";
  $("nbbig-away").hidden = true;
  $("nbbig-nav").hidden = n < 2; $("nbbig-pos").textContent = (pi + 1) + " / " + n;
  if (photo) photoUrl(photo).then((u) => {
    if (nbBig && nbBig.it === it && nbBig.pi !== pi) return; // moved on meanwhile
    if (u) { const im = elt("img", { alt: it.name + (n > 1 ? "，第 " + (pi + 1) + " 張" : "") }); im.src = u; pic.replaceChildren(im); pic.classList.add("ph"); }
    else $("nbbig-away").hidden = false;
  });
}
function openNbBig(it, from) {
  nbBig = { it, pi: it.pi || 0 }; paintNbBig();
  nbFrom = from; $("nbbig").hidden = false; armBack(); $("nbbig-close").focus();
}
const nbBigStep = (d) => { if (!nbBig) return; const n = nbBig.it.photos.length; nbBig.pi = (nbBig.pi + d + n) % n; paintNbBig(); };
$("nbbig-prev").addEventListener("click", () => nbBigStep(-1));
$("nbbig-next").addEventListener("click", () => nbBigStep(1));
$("nbbig").addEventListener("keydown", (e) => { if (e.key === "ArrowLeft") nbBigStep(-1); if (e.key === "ArrowRight") nbBigStep(1); });
function closeNbBig() { $("nbbig").hidden = true; if (nbFrom && nbFrom.isConnected) nbFrom.focus(); nbFrom = null; }
$("nbbig-close").addEventListener("click", closeNbBig);
$("nbbig").addEventListener("click", (e) => { if (e.target === $("nbbig")) closeNbBig(); });
document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !$("nbbig").hidden) closeNbBig(); });
$("nbbig-edit").addEventListener("click", () => { closeNbBig(); show("food"); });
$("nb-prev").addEventListener("click", () => nbGo(shift(weekOf(nbDay)[0], -1)));
$("nb-next").addEventListener("click", () => { const t = ymd(new Date()), n = shift(weekOf(nbDay)[6], 7); nbGo(n > t ? t : n); });
if (typeof ResizeObserver === "function") { let w = 0; new ResizeObserver(() => { const nw = $("nb-board").clientWidth; if (nw && nw !== w && page === "nb") { w = nw; paintBoard(); } }).observe($("nb-board")); }
