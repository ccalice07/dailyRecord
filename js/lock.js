// 健康日誌 — PIN lock for the on-device copy (local mode only; claude.ai storage belongs to the account).
// Off by default. When on, record keys (days and settings: DKEY and "dailyRecord._*") are stored encrypted
// (js/lib/vault.js). Web Crypto is async but the app reads localStorage synchronously, so unlocking decrypts
// every record once into lockCache; reads come from there, writes update it at once and are encrypted to
// localStorage in order in the background. Appearance, language and the error log stay plain.
// Loaded by index.html as a classic script; all files share one global scope.
const LOCK_HEADER = "dailyRecord._vault";
let lockKey = null, lockQueue = Promise.resolve();
const lockCache = new Map();
const isRecordKey = (k) => k.startsWith(DKEY) || k === LKEY || (k.startsWith("dailyRecord._") && k !== LOCK_HEADER);
function lockHeader() { try { return JSON.parse(localStorage.getItem(LOCK_HEADER) || "null"); } catch (e) { return null; } }
const lockOn = () => !!lockHeader();

// store: the localStorage calls of js/core.js (loadLocal, saveLocal, getMeta, setMeta) go through this.
const store = {
  get(k) { return lockKey && isRecordKey(k) ? (lockCache.has(k) ? lockCache.get(k) : null) : localStorage.getItem(k); },
  set(k, v) {
    if (!(lockKey && isRecordKey(k))) { localStorage.setItem(k, v); return; }
    lockCache.set(k, v); const key = lockKey;
    lockQueue = lockQueue.then(async () => {
      const ct = await encryptText(key, v);
      if (lockCache.get(k) === v && lockKey === key) localStorage.setItem(k, ct); // skip if changed or removed since
    }).catch((e) => reportError("lockWrite", e, "加密後存不進去，可能是空間滿了"));
  },
  remove(k) { lockCache.delete(k); localStorage.removeItem(k); },
  keys() { return lockKey ? [...new Set([...Object.keys(localStorage).filter((k) => !isRecordKey(k)), ...lockCache.keys()])] : Object.keys(localStorage); },
};
const lockFlush = () => lockQueue;

// Unlock: derive the key, decrypt every record into the cache. Values still in plain text (written before the
// lock was turned on, or during an interrupted switch) are encrypted now.
async function unlock(pin) {
  const key = await openVault(lockHeader(), pin); // throws { code: "wrong-pin" }
  const plain = [];
  for (const k of Object.keys(localStorage).filter(isRecordKey)) {
    const v = localStorage.getItem(k);
    lockCache.set(k, await decryptText(key, v));
    if (!isEncrypted(v)) plain.push(k);
  }
  lockKey = key;
  plain.forEach((k) => store.set(k, lockCache.get(k)));
}
async function lockEnable(pin) {
  const { header, key } = await createVault(pin);
  const all = Object.keys(localStorage).filter(isRecordKey).map((k) => [k, localStorage.getItem(k)]);
  localStorage.setItem(LOCK_HEADER, JSON.stringify(header)); // header first: a value encrypted without it would be lost
  lockKey = key; all.forEach(([k, v]) => store.set(k, v));
  await lockFlush();
}
async function lockDisable() {
  await lockFlush();
  const all = [...lockCache.entries()];
  lockKey = null; lockCache.clear();
  all.forEach(([k, v]) => localStorage.setItem(k, v));
  localStorage.removeItem(LOCK_HEADER); // last: until here, a reload still finds the header and the plain values
}
// After 刪除全部資料 (the keys are already gone from localStorage).
function lockForget() { lockKey = null; lockCache.clear(); }

// ---------- lock screen: shown before local data loads (js/boot.js useLocal) ----------
let lockFails = 0;
function askUnlock(then) {
  const box = $("lock"), pin = $("lock-pin"), msg = $("lock-msg"), go = $("lock-go");
  box.hidden = false; setTimeout(() => pin.focus(), 50);
  const tryIt = async () => {
    if (pinProblem(pin.value)) { msg.textContent = "請輸入你設定的 PIN（4–12 位數字）"; return; }
    go.disabled = true; msg.textContent = "解鎖中…";
    try {
      await unlock(pin.value);
      box.hidden = true; pin.value = ""; msg.textContent = ""; lockFails = 0;
      go.removeEventListener("click", tryIt); pin.removeEventListener("keydown", onKey);
      then();
    } catch (e) {
      if (e && e.code !== "wrong-pin") reportError("unlock", e);
      lockFails++; pin.value = "";
      msg.textContent = e && e.code === "wrong-pin" ? "PIN 不對" + (lockFails >= 3 ? "（已錯 " + lockFails + " 次，請稍等再試）" : "") : "解鎖失敗，請重新整理頁面再試";
      await new Promise((r) => setTimeout(r, lockFails >= 3 ? 3000 : 300)); // slows down guessing
    } finally { go.disabled = false; }
  };
  const onKey = (e) => { if (e.key === "Enter") tryIt(); };
  go.addEventListener("click", tryIt); pin.addEventListener("keydown", onKey);
}
$("lock-forgot").addEventListener("click", () => { $("lock-reset").hidden = !$("lock-reset").hidden; });
$("lock-word").addEventListener("input", () => { $("lock-wipe").disabled = $("lock-word").value.trim() !== "刪除"; });
$("lock-wipe").addEventListener("click", () => {
  Object.keys(localStorage).filter((k) => isRecordKey(k) || k === LOCK_HEADER).forEach((k) => localStorage.removeItem(k));
  location.reload();
});

// ---------- settings (privacy card): turn the lock on or off ----------
function paintLock() {
  const local = mode === "local" && !document.documentElement.classList.contains("demo"), on = local && !!lockKey;
  $("lockset").hidden = !local;
  $("lockset-state").textContent = on ? "已開啟：每次打開都要輸入 PIN" : "未開啟";
  $("lockset-on").hidden = on; $("lockset-off").hidden = !on; $("lockset-form").hidden = true;
}
$("lockset-on").addEventListener("click", () => { $("lockset-form").hidden = false; $("lockset-pin").focus(); });
$("lockset-save").addEventListener("click", async () => {
  const a = $("lockset-pin").value, b = $("lockset-pin2").value, msg = $("lockset-msg"); msg.hidden = false;
  const bad = pinProblem(a) || (a !== b ? "兩次輸入的 PIN 不一樣" : !$("lockset-ok").checked ? "請先勾選「我知道忘記 PIN 就無法復原」" : null);
  if (bad) { msg.textContent = bad; return; }
  $("lockset-save").disabled = true; msg.textContent = "加密中…";
  try {
    if (dirty) await flushSave();
    await lockEnable(a);
    $("lockset-pin").value = $("lockset-pin2").value = ""; $("lockset-ok").checked = false;
    msg.textContent = "已開啟 PIN 鎖 ✓"; paintLock();
  } catch (e) { reportError("lockEnable", e, "開啟 PIN 鎖失敗"); msg.textContent = "開啟失敗，資料沒有變動"; }
  finally { $("lockset-save").disabled = false; }
});
$("lockset-off").addEventListener("click", async () => {
  const msg = $("lockset-msg"); msg.hidden = false;
  try { if (dirty) await flushSave(); await lockDisable(); msg.textContent = "已關閉 PIN 鎖，紀錄改回不加密"; paintLock(); }
  catch (e) { reportError("lockDisable", e, "關閉 PIN 鎖失敗"); msg.textContent = "關閉失敗，請再試一次"; }
});
