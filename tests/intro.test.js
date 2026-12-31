// First visit intro, AI consent, settings validation and the weekly workout goal.
const { chromium } = require('playwright');
const { page, check, menuGo, local } = require('./helpers');
(async () => {
  const PAGE = page({ intro: true }); // no test flag: the intro and the consent sheet appear like for a real user
  const b = await chromium.launch();
  const prof = (p) => p.evaluate(() => JSON.parse(localStorage.getItem('dailyRecord._profile') || '{}'));
  const open = async (init) => {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
    if (init) await ctx.addInitScript(init);
    const p = await ctx.newPage(); p.errs = []; p.on('pageerror', (e) => p.errs.push(e.message));
    await p.route('**/*', (r) => local(r.request().url()) ? r.continue() : r.abort());
    await p.goto(PAGE); await require('./helpers').ready(p); return p;
  };

  // ---- intro, filled in ----
  let p = await open();
  check(await p.isVisible('#intro') && (await p.textContent('#intro-step')) === '1／2', 'new journal: intro step 1');
  check(await p.evaluate(() => { const g = document.querySelector('#intro-1 .seg'), r = g.getBoundingClientRect(), l = g.lastElementChild.getBoundingClientRect(); return r.right - l.right < 8; }), '女性／男性 fill the whole row');
  await p.fill('#in-height', '300'); await p.click('#intro-next');
  check(await p.isVisible('#in-height-err') && (await p.textContent('#in-height-err')).includes('100–250'), 'height out of range: message with the range');
  check(await p.getAttribute('#in-height', 'aria-invalid') === 'true' && (await p.textContent('#intro-step')) === '1／2', 'marked invalid, still step 1');
  await p.fill('#in-height', '165'); check(await p.isHidden('#in-height-err'), 'typing clears the message');
  await p.fill('#in-weight', '58'); await p.selectOption('#in-age', '25-34'); await p.click('[data-isex="f"]');
  await p.click('#intro-next');
  check((await p.textContent('#intro-step')) === '2／2', 'step 2');
  await p.click('[data-igoal="gain"]'); await p.click('[data-iweek="4"]'); await p.click('#intro-next'); await p.waitForTimeout(400);
  let pr = await prof(p);
  check(await p.isHidden('#intro'), 'intro closed');
  check(pr.introDone && pr.sex === 'f' && pr.height === 165 && pr.ageBand === '25-34' && pr.goalType === 'gain' && pr.weeklyWorkouts === 4, 'profile saved: ' + JSON.stringify(pr));
  check(!('birthday' in pr) && !('age' in pr), 'only an age band, no birthday');
  const today = await p.evaluate(() => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); });
  check(await p.evaluate((k) => (JSON.parse(localStorage.getItem('dailyRecord.day.' + k) || '{}').health || {}).weight, today) === 58, 'weight saved to today');
  check((await p.textContent('#h-wk')) === '本週運動 0／4 天', 'home: weekly goal 0／4: ' + await p.textContent('#h-wk'));
  check(await p.isHidden('#sex-ask'), 'no 生理性別 card: answered in the intro');

  // weekly goal counts today's exercise
  await p.click('#menubtn'); await menuGo(p, 'body'); await require('./helpers').openBody(p); await p.fill('#exercise', '30'); await p.waitForTimeout(300);
  await p.click('#tabbar [data-go="home"]');
  check((await p.textContent('#h-wk')) === '本週運動 1／4 天', 'exercise counts: ' + await p.textContent('#h-wk'));

  // settings: shows the intro answers; out-of-range values are flagged and nothing is saved
  await p.click('#menubtn'); await menuGo(p, 'set');
  check(await p.inputValue('#pf-height') === '165' && await p.inputValue('#pf-weekly') === '4' && await p.inputValue('#pf-type') === 'gain' && await p.inputValue('#pf-age') === '25-34', 'settings show intro answers');
  await p.fill('#pf-weekly', '9'); await p.fill('#pf-water', '2.5'); await p.click('#pf-save'); await p.waitForTimeout(200);
  check((await p.textContent('#pf-msg')).includes('2 個欄位') && (await prof(p)).weeklyWorkouts === 4, 'two bad fields: not saved');
  check((await p.textContent('#pf-weekly-err')).includes('1–7') && (await p.textContent('#pf-water-err')).includes('整數'), 'each field says what is allowed');
  await p.fill('#pf-weekly', '5'); await p.fill('#pf-water', '10'); await p.click('#pf-save'); await p.waitForTimeout(200);
  pr = await prof(p);
  check((await p.textContent('#pf-msg')).includes('已儲存') && pr.weeklyWorkouts === 5 && pr.waterGoal === 10, 'fixed: saved');
  await p.reload(); await require('./helpers').ready(p);
  check(await p.isHidden('#intro'), 'reload: intro not shown again');
  check(!p.errs.length, 'no page errors: ' + p.errs.join(' | '));

  // ---- intro skipped ----
  p = await open();
  await p.click('#intro-skip'); await p.waitForTimeout(300);
  pr = await prof(p);
  check(await p.isHidden('#intro') && pr.introDone && !pr.sex && !pr.weeklyWorkouts, 'skip: saved as done, nothing else');
  check(await p.isHidden('#sex-ask') && await p.isVisible('#demo-card'), 'skip: 生理性別 is not asked again on home, the demo is still offered');
  await p.reload(); await require('./helpers').ready(p); check(await p.isHidden('#intro'), 'skip: not shown again');

  // existing journal (has days): no intro
  p = await open(() => { if (!sessionStorage.getItem('s')) { sessionStorage.setItem('s', '1'); localStorage.setItem('dailyRecord.day.2026-01-01', JSON.stringify({ date: '2026-01-01', water: 2 })); } });
  check(await p.isHidden('#intro'), 'journal with days: no intro');

  // ---- AI consent ----
  p = await open(() => {
    if (!sessionStorage.getItem('s')) { sessionStorage.setItem('s', '1'); localStorage.setItem('dailyRecord._profile', JSON.stringify({ sex: 'm', introDone: true })); }
    window.__calls = 0;
    const smp = { json: async (q) => { window.__calls++; window.__last = typeof q === 'string' ? q : JSON.stringify(q);
      return { kcal: 500, protein_g: 20, carbs_g: 60, fat_g: 15, fiber_g: 3, sodium_mg: 900, assumption: '一碗', summary: '好', today: '休息', progress: [], adjust: [], recovery: [], caution: '' }; } };
    window.claude = { use: async (n) => n === 'sample' ? smp : n === 'user' ? { id: async () => 'u1', can: async () => false } : { collection: () => ({}) } };
  });
  await p.click('#menubtn'); await menuGo(p, 'food');
  await p.fill('#m-food', '牛肉麵'); await p.click('#m-add'); await p.waitForTimeout(200);
  check(await p.isVisible('#aiask') && (await p.textContent('#aiask-what')).includes('餐點'), 'first AI use: consent sheet says what is sent');
  await p.click('#aiask-no'); await p.waitForTimeout(200);
  check(await p.evaluate(() => window.__calls) === 0, 'declined: nothing sent');
  check((await p.innerText('#meals')).includes('牛肉麵'), 'declined: meal still added');
  await p.fill('#m-food', '水餃'); await p.click('#m-add'); await p.waitForTimeout(200);
  check(await p.isHidden('#aiask') && await p.evaluate(() => window.__calls) === 0, 'declined: automatic estimate does not ask again');
  await p.click('#menubtn'); await menuGo(p, 'plan'); await p.click('#wk-adv-btn'); await p.waitForTimeout(200);
  check(await p.isVisible('#aiask'), 'a button press asks again');
  await p.keyboard.press('Escape'); await p.waitForTimeout(100);
  check(await p.isHidden('#aiask') && (await p.textContent('#wk-adv-msg')).includes('沒有同意'), 'Escape = decline, message says how to turn it on');
  await p.click('#wk-adv-btn'); await p.waitForTimeout(100); await p.click('#aiask-yes'); await p.waitForTimeout(400);
  check(await p.evaluate(() => window.__calls) === 1 && (await prof(p)).aiConsent === true, 'agreed: sent and remembered');
  check(await p.evaluate(() => window.__last.includes('"weekly_goal_days":3')), 'workout data has the weekly goal');
  await p.reload(); await require('./helpers').ready(p);
  await p.click('#menubtn'); await menuGo(p, 'food'); await p.fill('#m-food', '便當'); await p.click('#m-add'); await p.waitForTimeout(400);
  check(await p.isHidden('#aiask') && await p.evaluate(() => window.__calls) === 1, 'after reload: estimates without asking');
  await p.click('#menubtn'); await menuGo(p, 'set');
  await require('./helpers').openData(p); 
  check(await p.isChecked('#pf-ai'), 'settings: AI allowed is checked');
  await p.uncheck('#pf-ai'); await p.waitForTimeout(200);
  check((await prof(p)).aiConsent === false, 'turned off in settings');
  await p.click('#menubtn'); await menuGo(p, 'food'); await p.fill('#m-food', '沙拉'); await p.click('#m-add'); await p.waitForTimeout(300);
  check(await p.isHidden('#aiask') && await p.evaluate(() => window.__calls) === 1, 'turned off: automatic estimate neither asks nor sends');
  check(!p.errs.length, 'no page errors: ' + p.errs.join(' | '));
  await b.close();
})();
