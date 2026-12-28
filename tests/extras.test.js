const { chromium } = require('playwright');
const { check } = require('./helpers');
(async () => {
  const PAGE = require('./helpers').page();
  const b = await chromium.launch();
  for (const scheme of ['light', 'dark']) {
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, colorScheme: scheme });
  await ctx.addInitScript(() => {
    window.__clip = null; window.__prompt = '';
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: async (t) => { if (window.__clipFail) throw new Error('no'); window.__clip = t; } }, configurable: true });
    const smp = { json: async (pr) => { window.__prompt = typeof pr === 'string' ? pr : JSON.stringify(pr); return { summary: 's', sleep: ['a'], food: [], body: [], tips: [], see_doctor: '' }; } };
    window.claude = { use: async (n) => n === 'sample' ? smp : n === 'user' ? { id: async () => 'u1', can: async () => false } : { collection: () => ({}) } };
    if (localStorage.getItem('seeded') || localStorage.getItem('dailyRecord._profile')) return; localStorage.setItem('seeded', '1');
    const t = new Date(), k = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
    const o = {}; const beds = ['00:30', '01:30', '23:30', '01:00', '00:30', '01:30'];
    for (let i = 1; i <= 6; i++) { const d = new Date(t); d.setDate(d.getDate() - i); o[k(d)] = { date: k(d), updatedAt: '2026-12-01T00:00:00Z', sleep: { bed: beds[i - 1], wake: '08:30' }, meals: [{ type: '午餐', food: '便當', nut: { kcal: 600, protein: 25, carbs: 1, fat: 1, fiber: 1, sodium: 1 } }], water: 3, health: { mood: i <= 2 ? 2 : 4, weight: 43, symptoms: [] } }; }
    // period 40 days ago, 5 days -> delayed
    for (let i = 40; i < 45; i++) { const d = new Date(t); d.setDate(d.getDate() - i); o[k(d)] = { date: k(d), period: { flow: 3 }, health: { symptoms: [] }, meals: [] }; }
    const td = k(t); o[td] = { date: td, sleep: { bed: '01:00', wake: '08:00' }, meals: [{ type: '早餐', food: '蛋', nut: { kcal: 100, protein: 30, carbs: 1, fat: 1, fiber: 0, sodium: 1 } }], water: 2, health: { symptoms: [] } };
    localStorage.setItem('dailyRecord.days', JSON.stringify(o));
    localStorage.setItem('dailyRecord._profile', JSON.stringify({ height: 155 }));
  });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.route('**/*', r => require('./helpers').local(r.request().url()) ? r.continue() : r.abort());
  await p.goto(PAGE); await require('./helpers').ready(p);
  const go = async (pg) => { await p.click('#menubtn'); await require('./helpers').menuGo(p, pg); await p.waitForTimeout(250); };
  if (scheme === 'light') {
    console.log('home before:', await p.textContent('#h-sleep-big'), '| prot hidden:', await p.isHidden('#h-prot'), '| cycle:', await p.textContent('#h-cycle'), '| rose:', await p.evaluate(() => document.getElementById('h-cycle').classList.contains('rose')));
    await go('set'); console.log('height kept in form:', await p.inputValue('#pf-height'), '| hint:', await p.textContent('#pf-protein-hint'));
    await p.fill('#pf-sleep', '8'); await p.fill('#pf-protein', '60'); await p.click('#pf-save'); await p.waitForTimeout(200);
    console.log('save:', await p.textContent('#pf-msg'), '| profile:', await p.evaluate(() => localStorage.getItem('dailyRecord._profile')));
    await p.reload(); await require('./helpers').ready(p); console.log('after reload form:', await p.inputValue('#pf-sleep'), await p.inputValue('#pf-protein'));
    await go('home'); console.log('home goals:', await p.textContent('#h-sleep-big'), '|', await p.textContent('#h-prot'));
    await p.click('.tile.h'); console.log('cycle tile → body page:', await p.evaluate(() => document.getElementById('view-day').dataset.show));
    // mood note + cheer
    console.log('moodnote hidden before:', await p.isHidden('#moodnote-wrap'));
    await p.locator('#mood button').nth(1).click(); console.log('after 低落: note visible', await p.isVisible('#moodnote-wrap'), '| cheer:', await p.isVisible('#cheer'));
    await p.fill('#moodnote', '工作壓力大'); await p.waitForTimeout(1300);
    const today = await p.inputValue('#date');
    console.log('saved moodNote:', JSON.parse(await p.evaluate(() => JSON.stringify(Object.fromEntries(Object.keys(localStorage).filter((k) => k.startsWith('dailyRecord.day.')).map((k) => [k.slice(16), JSON.parse(localStorage.getItem(k))])))))[today].health.moodNote);
    await go('ai'); await p.waitForTimeout(300);
    console.log('prompt has goals/bed/mood:', await p.evaluate(() => ['sleep_goal_h', 'protein_goal_g', 'bed_time', '工作壓力大'].map(x => window.__prompt.includes(x))));
    await go('past'); await p.click('[data-past="sleep"]'); console.log('regularity:', (await p.innerText('#past-stats')).replace(/\n/g, ' '));
    await p.click('[data-past="body"]'); console.log('mood note in history:', (await p.innerText('#pastlist .day >> nth=0')).includes('心情小記'));
    await go('hist');
    // the seeded nights are 1–6 days ago: on a Monday they are all in last week
    if (new Date().getDay() === 1) { await p.click('#rp-prev'); await p.waitForTimeout(150); }
    console.log('report row:', await p.evaluate(() => document.getElementById('report-card').innerText.includes('睡眠達標')));
    check(await p.evaluate(() => document.getElementById('report-card').innerText.includes('睡眠達標')), 'report shows sleep goal row');
    // backup
    await go('set'); await p.click('#bk-copy'); await p.waitForTimeout(100);
    const clip = await p.evaluate(() => window.__clip); const data = JSON.parse(clip);
    console.log('copy msg:', await p.textContent('#bk-msg'), '| days in backup:', Object.keys(data.days).length, '| profile sleepGoal:', data.profile.sleepGoal);
    check(Object.keys(data.days).length > 0 && data.profile.sleepGoal === 8, 'backup has days and goals');
    await p.evaluate(() => { window.__clipFail = true; }); await p.click('#bk-copy'); console.log('fallback textarea visible:', await p.isVisible('#bk-out'), (await p.inputValue('#bk-out')).length > 100);
    // wipe & restore; keep one local day newer
    const keys = Object.keys(data.days).sort(); const keep = keys[keys.length - 2];
    await p.evaluate(([keep]) => { const o = JSON.parse(JSON.stringify(Object.fromEntries(Object.keys(localStorage).filter((k) => k.startsWith('dailyRecord.day.')).map((k) => [k.slice(16), JSON.parse(localStorage.getItem(k))])))); const n = { [keep]: { ...o[keep], updatedAt: '2099-01-01T00:00:00Z', water: 9 } }; localStorage.setItem('dailyRecord.days', JSON.stringify(n)); localStorage.removeItem('dailyRecord._profile'); }, [keep]);
    await p.reload(); await require('./helpers').ready(p); await go('set');
    await require('./helpers').openData(p); await p.click('#bk-restore summary'); await p.fill('#bk-in', 'not json'); await p.click('#bk-go'); console.log('bad input:', await p.textContent('#bk-in-msg'));
    await p.fill('#bk-in', clip); await p.click('#bk-go'); console.log('arm:', await p.textContent('#bk-go')); await p.click('#bk-go'); await p.waitForTimeout(300);
    const after = JSON.parse(await p.evaluate(() => JSON.stringify(Object.fromEntries(Object.keys(localStorage).filter((k) => k.startsWith('dailyRecord.day.')).map((k) => [k.slice(16), JSON.parse(localStorage.getItem(k))])))));
    console.log('restore msg:', await p.textContent('#bk-in-msg'), '| days now:', Object.keys(after).length, '| newer kept water:', after[keep].water, '| profile restored:', await p.evaluate(() => localStorage.getItem('dailyRecord._profile')));
    check((await p.textContent('#bk-in-msg')).includes('已還原'), 'restore merges backup');
    // a backup with bad fields: wrong types are dropped, unusable days skipped, nothing crashes
    const badBk = JSON.stringify({ app: 'health-journal', v: 1, days: { '2025-01-01': { water: 'lots', health: { mood: 9, note: 'ok', __proto__x: 1 }, meals: [{ food: 'x'.repeat(5000) }, { food: '粥' }] }, '2025-01-02': 'nope', 'bad-key': {} } });
    await p.fill('#bk-in', badBk); await p.click('#bk-go'); await p.click('#bk-go'); await p.waitForTimeout(300);
    const r1 = JSON.parse(await p.evaluate(() => JSON.stringify(Object.fromEntries(Object.keys(localStorage).filter((k) => k.startsWith('dailyRecord.day.')).map((k) => [k.slice(16), JSON.parse(localStorage.getItem(k))])))))['2025-01-01'];
    check(r1 && r1.water === undefined && r1.health.mood === undefined && r1.health.note === 'ok' && r1.meals.length === 1 && r1.meals[0].food === '粥', 'bad fields dropped, good ones kept');
    check((await p.textContent('#bk-in-msg')).includes('2 天格式不正確'), 'unusable days reported');
    await p.screenshot({ path: 'set-light.png', fullPage: true });
    await go('home'); await p.screenshot({ path: 'home-goals.png' });
  } else { await go('set'); await p.screenshot({ path: 'set-dark.png', fullPage: true }); await go('body'); await p.locator('#mood button').nth(0).click(); await p.screenshot({ path: 'body-dark.png', fullPage: true }); }
  console.log(scheme, 'errs', errs);
  await ctx.close();
  }
  await b.close();
})();
