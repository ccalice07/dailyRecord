// 健康日誌 — 使用者條款: a health notice and the privacy policy, shown once before anything else (then the
// first-visit intro, js/intro.js). Agreeing is kept in the profile (synced with the account) and on this
// device, so a trial without an account isn't asked again. Reopened read-only from 設定 → 隱私與資料管理.
// Loaded by index.html as a classic script; all files share one global scope.
const TERMS_VERSION = "2026-12-28", TERMS_KEY = "dailyRecord.termsOk";
let termsReadOnly = false;
const termsAccepted = () => profile.termsOk === TERMS_VERSION || localStorage.getItem(TERMS_KEY) === TERMS_VERSION;
function showTerms(readOnly) {
  termsReadOnly = !!readOnly;
  $("terms-ok").textContent = readOnly ? "關閉" : "同意並開始";
  $("terms-ai-row").hidden = !!readOnly;
  $("terms-ai").checked = aiAgreed() && profile.aiConsent === true;
  $("terms").hidden = false;
  $("terms").querySelector(".terms-body").scrollTop = 0;
  $("terms-ok").focus();
}
function maybeTerms() {
  const skip = window.__testSkipTerms || document.documentElement.classList.contains("demo");
  if (skip || termsAccepted()) { maybeIntro(); return; }
  showTerms(false);
}
$("terms-ok").addEventListener("click", async () => {
  $("terms").hidden = true;
  if (termsReadOnly) { $("terms-view").focus(); return; }
  try { localStorage.setItem(TERMS_KEY, TERMS_VERSION); } catch (e) { /* private mode: asked again next time */ }
  const next = { ...profile, termsOk: TERMS_VERSION };
  if (!document.documentElement.classList.contains("no-ai") && $("terms-ai").checked) { next.aiConsent = true; aiDeclined = false; }
  try { await setMeta("profile", next); profile = next; paintSettings(); } catch (e) { reportError("terms", e); }
  maybeIntro();
});
$("terms-view").addEventListener("click", () => showTerms(true));
document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !$("terms").hidden && termsReadOnly) $("terms-ok").click(); });
