// 健康日誌 — 美食手帳: meal photos kept only on this phone (IndexedDB), and the sticker notebook page.
// A meal holds just { photo: "p…" } (js/lib/notebook.js); the picture never syncs, never goes to a backup or to AI.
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
    const used = new Set(); days.forEach((r) => (r.meals || []).forEach((m) => { if (m.photo) used.add(m.photo); }));
    (draft.meals || []).forEach((m) => { if (m.photo) used.add(m.photo); });
    const keys = days.sortedKeys(), oldest = mode === "db" ? keys[0] || "9999" : "0000";
    for (const p of await photoList()) if (!used.has(p.id) && p.day >= oldest && Date.now() - p.at > 60000) await photoDel(p.id);
  } catch (e) { if (photoOk) reportError("photoSweep", e); }
}

// ---------- 飲食: 「📷 加照片」 attaches a photo to the next meal added ----------
let pendingPhoto = null; // { id, url } waiting for 「加入這一餐」
async function pickMealPhoto(file) {
  const msg = $("m-pic-msg"); msg.hidden = true;
  if (!file) return null;
  try {
    const blob = await photoSquare(file), id = await photoPut(blob, cur);
    return { id, url: await photoUrl(id) };
  } catch (e) {
    msg.hidden = false;
    msg.textContent = photoOk ? "照片讀不出來，換一張再試" : "這個瀏覽器不能存照片（可能是無痕模式），文字照樣可以記錄";
    if (photoOk) reportError("mealPhoto", e);
    return null;
  }
}
function paintPendingPhoto() {
  const box = $("m-pic"), img = $("m-pic-img");
  box.hidden = !pendingPhoto; $("m-pic-l").hidden = !!pendingPhoto;
  if (pendingPhoto) img.src = pendingPhoto.url; else img.removeAttribute("src");
}
$("m-pic-in").addEventListener("change", async () => {
  const f = $("m-pic-in").files && $("m-pic-in").files[0]; $("m-pic-in").value = "";
  const p = await pickMealPhoto(f); if (!p) return;
  if (pendingPhoto) photoDel(pendingPhoto.id).catch(() => {});
  pendingPhoto = p; paintPendingPhoto();
  if (!$("m-food").value.trim()) $("m-food").focus();
});
$("m-pic-x").addEventListener("click", () => { if (pendingPhoto) photoDel(pendingPhoto.id).catch(() => {}); pendingPhoto = null; paintPendingPhoto(); $("m-pic-l").focus(); });
// js/food.js m-add calls this for the meal it is adding.
function takePendingPhoto(meal) { if (!pendingPhoto) return; meal.photo = pendingPhoto.id; pendingPhoto = null; paintPendingPhoto(); }
// The round thumbnail in a meal row (js/food.js paintMeals).
function mealThumb(m) {
  const t = elt("span", { className: "meal-pic" }); t.setAttribute("aria-hidden", "true");
  photoUrl(m.photo).then((u) => { if (u) t.style.backgroundImage = "url(" + JSON.stringify(u) + ")"; else t.classList.add("away"); });
  return t;
}

// ---------- 美食手帳 page ----------
let nbDay = null;
const nbWeekName = ["一", "二", "三", "四", "五", "六", "日"];
function kcalGoal() { return (profile && profile.kcalGoal) || 0; }
function nbRing(pct, label, sel) {
  const r = 15, c = 2 * Math.PI * r, svg = svgEl("svg", { viewBox: "0 0 36 36", "aria-hidden": "true", class: "nb-ring" });
  svg.appendChild(svgEl("circle", { cx: 18, cy: 18, r, class: "nb-ring-bg" }));
  if (pct > 0) svg.appendChild(svgEl("circle", { cx: 18, cy: 18, r, class: "nb-ring-fg", "stroke-dasharray": (c * pct).toFixed(1) + " " + c.toFixed(1), transform: "rotate(-90 18 18)" }));
  const t = svgEl("text", { x: 18, y: 22.5, "text-anchor": "middle", class: "nb-ring-t" + (sel ? " sel" : "") }); t.textContent = label; svg.appendChild(t);
  return svg;
}
function renderNotebook() {
  const today = ymd(new Date());
  if (!nbDay) nbDay = cur || today;
  const goal = kcalGoal(), week = weekOf(nbDay), mealsOf = (d) => d === cur ? (draft.meals || []) : ((days.get(d) || {}).meals || []);
  // week strip
  $("nb-week").replaceChildren(...week.map((d, i) => {
    const ms = mealsOf(d), k = dayKcal(ms), sel = d === nbDay, fut = d > today;
    const b = elt("button", { type: "button", className: "nb-day" + (sel ? " sel" : "") + (d === today ? " today" : "") });
    b.dataset.d = d; b.disabled = fut; b.setAttribute("aria-pressed", String(sel));
    b.append(elt("span", { className: "nb-wd" }, nbWeekName[i]), nbRing(ringPct(k, goal, ms.length > 0), String(parse(d).getDate()), sel),
      elt("span", { className: "sr-only" }, "，" + (parse(d).getMonth() + 1) + " 月 " + parse(d).getDate() + " 日" + (ms.length ? "，" + ms.length + " 餐" + (k ? " " + k + " 大卡" : "") : "，沒有記錄")));
    b.addEventListener("click", () => { nbDay = d; renderNotebook(); });
    return b;
  }));
  $("nb-next").disabled = week[6] >= today;
  // page
  const dt = parse(nbDay), items = notebookItems(mealsOf(nbDay)), k = dayKcal(mealsOf(nbDay));
  $("nb-date").textContent = (dt.getMonth() + 1) + " 月 " + dt.getDate() + " 日 " + WEEK[dt.getDay()];
  $("nb-kcal").replaceChildren(elt("b", {}, String(k)), goal ? elt("span", { className: "nb-goal" }, " / " + goal) : "", elt("small", {}, " kcal"));
  const box = $("nb-items");
  if (!items.length) {
    const go = elt("button", { type: "button", className: "btn primary", id: "nb-shoot" }, "📷 拍照記下");
    go.addEventListener("click", () => { goto(nbDay); show("food"); setTimeout(() => $("m-pic-in").click(), 50); });
    box.replaceChildren(elt("div", { className: "nb-empty" }, elt("p", {}, nbDay === today ? "今天還沒有貼紙，拍一張吧！" : "這天沒有飲食記錄"), nbDay <= today ? go : ""));
  } else {
    box.replaceChildren(...items.map((it, i) => nbSticker(it, i)));
  }
  photoList().then((all) => {
    const inWeek = new Set(week), weekN = all.filter((x) => inWeek.has(x.day)).length;
    $("nb-count").textContent = "已收集 " + all.length + " 張美食貼紙 · 這週 " + weekN + " 張";
  }, () => { $("nb-count").textContent = "這個瀏覽器不能存照片，手帳先用文字貼紙"; });
}
function nbSticker(it, i) {
  const b = elt("button", { type: "button", className: "nb-st " + (i % 2 ? "r" : "l") });
  const pic = elt("span", { className: "nb-pic" }, elt("span", { className: "nb-emoji" }, it.emoji));
  pic.setAttribute("aria-hidden", "true");
  if (it.photo) photoUrl(it.photo).then((u) => {
    if (u) { const im = elt("img", { alt: "" }); im.src = u; pic.replaceChildren(im); pic.classList.add("ph"); }
    else { pic.classList.add("away"); b.dataset.away = "1"; }
  });
  b.append(pic, elt("span", { className: "nb-name" }, it.name), elt("span", { className: "nb-k" }, it.kcal != null ? it.kcal + " kcal" : it.type));
  b.addEventListener("click", () => openNbBig(it, b));
  return b;
}
function openNbBig(it, from) {
  const dlg = $("nbbig"), pic = $("nbbig-pic");
  $("nbbig-h").textContent = it.name;
  $("nbbig-meta").textContent = [it.type, it.time, it.kcal != null ? "約 " + it.kcal + " 大卡" : ""].filter(Boolean).join(" · ");
  pic.replaceChildren(elt("span", { className: "nb-emoji" }, it.emoji)); pic.className = "nbbig-pic";
  $("nbbig-away").hidden = true;
  if (it.photo) photoUrl(it.photo).then((u) => {
    if (u) { const im = elt("img", { alt: it.name }); im.src = u; pic.replaceChildren(im); pic.classList.add("ph"); }
    else $("nbbig-away").hidden = false;
  });
  nbFrom = from; dlg.hidden = false; armBack(); $("nbbig-close").focus();
}
let nbFrom = null;
function closeNbBig() { $("nbbig").hidden = true; if (nbFrom && nbFrom.isConnected) nbFrom.focus(); nbFrom = null; }
$("nbbig-close").addEventListener("click", closeNbBig);
$("nbbig").addEventListener("click", (e) => { if (e.target === $("nbbig")) closeNbBig(); });
document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !$("nbbig").hidden) closeNbBig(); });
$("nbbig-edit").addEventListener("click", () => { closeNbBig(); goto(nbDay); show("food"); });
$("nb-prev").addEventListener("click", () => { nbDay = shift(weekOf(nbDay)[0], -1); renderNotebook(); });
$("nb-next").addEventListener("click", () => { const t = ymd(new Date()), n = shift(weekOf(nbDay)[6], 7); nbDay = n > t ? t : n; renderNotebook(); });
