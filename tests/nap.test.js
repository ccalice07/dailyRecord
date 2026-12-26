const { chromium } = require('playwright');
(async () => {
  const PAGE = require('./helpers').page();
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
  // freeze clock at Wed 2026-12-02 15:30 local
  await ctx.addInitScript(() => {
    const fixed = new Date(2026, 11, 2, 15, 30).getTime(), RD = Date;
    class FD extends RD { constructor(...a) { super(...(a.length ? a : [fixed])); } static now() { return fixed; } }
    window.Date = FD;
  });
  await ctx.addInitScript(() => {
    if (localStorage.getItem('seeded')) return; localStorage.setItem('seeded', '1');
    const days = {};
    const put = (d, o) => days[d] = Object.assign({ date: d }, o);
    // last week (11/23-11/29)
    put('2026-11-24', { sleep: { bed: '00:30', wake: '07:00', quality: 3 }, water: 5, health: { mood: 3, energy: 2, workout: 'A', exercise: 45 } });
    put('2026-11-26', { sleep: { bed: '01:00', wake: '07:00', quality: 2 }, water: 4, health: { mood: 3, energy: 3 } });
    // this week
    put('2026-11-30', { sleep: { bed: '23:30', wake: '07:30', quality: 4 }, water: 8, meals: [{ type: '午餐', food: 'x', nut: { kcal: 650, protein: 35, carbs: 70, fat: 20, fiber: 5, sodium: 900 } }], health: { mood: 4, energy: 4, workout: 'B', exercise: 45, weight: 43.5, symptoms: ['疲倦'] } });
    put('2026-12-01', { sleep: { bed: '00:00', wake: '07:00', quality: 3 }, water: 6, health: { mood: 4, energy: 3, weight: 43.8, symptoms: ['疲倦'] } });
    put('2026-12-02', { sleep: { bed: '00:15', wake: '07:15', quality: 3 }, water: 1, waterTimes: ['09:10'], health: { mood: 3 } });
    localStorage.setItem('dailyRecord.days', JSON.stringify(days));
    window.claude = { use: async (n) => n === 'sample' ? Object.assign(async () => ({ text: '' }), {
      json: async (input) => { window.__sent = input; return { summary: '這週睡眠進步了。', highlights: ['平均睡 7.2 小時'], focus: ['每天喝滿 8 杯水'] }; }, limits: async () => ({}) }) : null };
  });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.route('**/*', r => require('./helpers').local(r.request().url()) ? r.continue() : r.abort());
  await p.goto(PAGE); await require('./helpers').ready(p); await p.click('#menubtn'); await p.click('#menu [data-go="sleep"]');
  const days = async () => JSON.parse(await p.evaluate(() => JSON.stringify(Object.fromEntries(Object.keys(localStorage).filter((k) => k.startsWith('dailyRecord.day.')).map((k) => [k.slice(16), JSON.parse(localStorage.getItem(k))])))))['2026-12-02'].sleep;
  const add = async (a, b) => { await p.fill('#napStart', a); await p.fill('#napEnd', b); const m = await p.textContent('#napMsg'); await p.click('#napAdd'); await p.waitForTimeout(300); return m; };
  console.log('preview:', await add('15:00', '16:20'));
  let s = await days(); console.log('saved:', JSON.stringify(s.naps), s.nap, '| nap ro:', await p.evaluate(() => document.getElementById('nap').readOnly), '|', await p.textContent('#savemsg'));
  console.log('cross-midnight preview:', await add('23:30', '00:10'));
  s = await days(); console.log(JSON.stringify(s.naps), s.nap);
  await p.fill('#napStart', '10:00'); await p.fill('#napEnd', '10:00'); console.log('same:', await p.textContent('#napMsg')); await p.click('#napAdd'); console.log('err:', await p.textContent('#napMsg'));
  await p.fill('#napStart', '15:30'); await p.fill('#napEnd', '15:50'); await p.click('#napAdd'); await p.waitForTimeout(300); console.log('overlap:', await p.textContent('#napMsg'));
  await p.locator('.napedit').nth(1).click(); console.log('edit fields:', await p.inputValue('#napStart'), await p.inputValue('#napEnd'), await p.textContent('#napAdd'));
  await p.locator('.napchip').first().screenshot({ path: 'nap-chip.png' });
  await p.fill('#napEnd', '16:00'); await p.click('#napAdd'); await p.waitForTimeout(300);
  s = await days(); console.log('after edit:', JSON.stringify(s.naps), s.nap);
  for (let i = 0; i < 3; i++) { await p.locator('.napx').first().click(); }
  console.log('after delete all: nap=', await p.inputValue('#nap'), 'ro:', await p.evaluate(() => document.getElementById('nap').readOnly));
  await p.fill('#napStart', '18:00'); await p.fill('#napEnd', '19:00'); await p.click('#napAdd'); await p.waitForTimeout(300);
  await p.locator('section.sleep').screenshot({ path: 'nap.png' });
  console.log('errors:', errs); await b.close();
})();
