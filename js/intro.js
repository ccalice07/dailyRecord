// 健康日誌 — first visit: two short steps (about you, your goal), each skippable.
// Shown once, only for a new journal: no days, no 生理性別 and profile.introDone not set (see maybeIntro).
// Writes the same profile fields as 目標與設定 (js/health.js), plus ageBand and goalType; today's weight goes
// into today's record. Loaded by index.html as a classic script; all files share one global scope.
const intro = { step: 1, sex: null, goal: null, weekly: 3 };
const INTRO_GOALS = { lose: "減脂", gain: "增肌", keep: "維持健康" };
function maybeIntro() {
  const fresh = !days.size && !profile.introDone && !profile.sex;
  if (!fresh || window.__testSkipIntro || document.documentElement.classList.contains("demo") || !$("intro").hidden) return;
  const box = $("in-weekly");
  if (!box.childElementCount) for (let n = 1; n <= 7; n++) {
    const b = document.createElement("button"); b.type = "button"; b.dataset.iweek = n; b.textContent = n; box.appendChild(b);
  }
  showIntroStep(1); $("intro").hidden = false; $("intro-next").focus();
}
function paintIntro() {
  document.querySelectorAll("[data-isex]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.isex === intro.sex)));
  document.querySelectorAll("[data-igoal]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.igoal === intro.goal)));
  document.querySelectorAll("[data-iweek]").forEach((b) => b.setAttribute("aria-pressed", String(Number(b.dataset.iweek) === intro.weekly)));
}
function showIntroStep(n) {
  intro.step = n;
  $("intro-1").hidden = n !== 1; $("intro-2").hidden = n !== 2;
  $("intro-step").textContent = n + "／2";
  $("intro-next").textContent = n === 1 ? "下一步" : "完成";
  $("intro-skip").textContent = n === 1 ? "略過" : "略過這步";
  $("intro-msg").hidden = true; paintIntro();
}
$("intro").addEventListener("click", (e) => {
  const t = e.target.closest("[data-isex],[data-igoal],[data-iweek]"); if (!t) return;
  if (t.dataset.isex) intro.sex = intro.sex === t.dataset.isex ? null : t.dataset.isex;
  if (t.dataset.igoal) intro.goal = intro.goal === t.dataset.igoal ? null : t.dataset.igoal;
  if (t.dataset.iweek) intro.weekly = Number(t.dataset.iweek);
  paintIntro();
});
["in-height", "in-weight"].forEach((id) => $(id).addEventListener("input", () => fieldErr(id, "")));
// Step 1 values, or null (with the fields marked) when one is out of range. Empty fields are fine.
function introStep1() {
  const out = {}; let bad = null;
  [["height", "in-height", 100, 250, "cm"], ["weight", "in-weight", 20, 300, "kg"]].forEach(([k, id, lo, hi, unit]) => {
    const raw = $(id).value.trim();
    if (raw === "" && !$(id).validity.badInput) { fieldErr(id, ""); return; }
    const err = raw === "" ? "請輸入數字" : rangeErr(raw, lo, hi, false, unit);
    fieldErr(id, err); if (err) bad = bad || id; else out[k] = Number(raw);
  });
  if (bad) { $(bad).focus(); return null; }
  return out;
}
let introStep1Data = {};
// keep: whether to save what step 2 holds (完成) or not (略過這步). Step 1 is kept once it was passed.
async function finishIntro(keep) {
  const next = { ...profile, introDone: true }, s1 = introStep1Data;
  if (intro.sex) next.sex = intro.sex;
  if (s1.height) next.height = s1.height;
  if ($("in-age").value) next.ageBand = $("in-age").value;
  if (keep) { if (intro.goal) next.goalType = intro.goal; next.weeklyWorkouts = intro.weekly; }
  try { await setMeta("profile", next); } catch (e) { reportError("intro", e, "設定沒存起來，之後可以在「目標與設定」再填"); }
  profile = next;
  if (s1.weight && cur === ymd(new Date())) { draft.health.weight = s1.weight; $("weight").value = s1.weight; markDirty(); saveDraft(); }
  $("intro").hidden = true;
  paintCycleMode(); renderCycle(); renderPlan(); renderReport(); paintSettings(); renderHistory(); paintHome();
  toast(keep || intro.sex || s1.height ? "設定好了，開始記錄吧！" : "之後可以在「計畫與設定 → 目標與設定」補填");
  $("apptitle").focus();
}
$("intro-next").addEventListener("click", () => {
  if (intro.step === 1) { const d = introStep1(); if (!d) return; introStep1Data = d; showIntroStep(2); $("intro-next").focus(); return; }
  finishIntro(true);
});
$("intro-skip").addEventListener("click", () => {
  if (intro.step === 1) { introStep1Data = {}; intro.sex = null; $("in-age").value = ""; finishIntro(false); return; }
  finishIntro(false);
});
