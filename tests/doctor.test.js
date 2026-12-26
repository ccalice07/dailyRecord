const { chromium } = require('playwright');
const { check } = require('./helpers');
(async () => {
  const PAGE = require('./helpers').page();
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
  await ctx.addInitScript(() => {
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: async (t) => { window.__clip = t; } }, configurable: true });
    if (localStorage.getItem('seeded')) return; localStorage.setItem('seeded', '1');
    const t = new Date(), k = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
    const o = {};
    for (let i = 0; i < 100; i++) { const d = new Date(t); d.setDate(d.getDate() - i);
      const r = { date: k(d), sleep: { bed: '01:00', wake: i % 3 ? '08:00' : '06:30' }, meals: [], water: 4, health: { mood: i < 5 ? 2 : 3, energy: 3, weight: +(43 + i * 0.01).toFixed(1), symptoms: i % 4 === 0 ? ['疲倦'] : [], note: i === 3 ? '頭暈' : undefined } };
      if ((i >= 45 && i < 50) || (i >= 75 && i < 80)) r.period = { flow: 3, pain: i === 46 ? 2 : 1 };
      o[k(d)] = r; }
    localStorage.setItem('dailyRecord.days', JSON.stringify(o));
    localStorage.setItem('dailyRecord._profile', JSON.stringify({ height: 155 }));
  });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.route('**/*', r => require('./helpers').local(r.request().url()) ? r.continue() : r.abort());
  await p.goto(PAGE); await require('./helpers').ready(p);
  await p.click('#menubtn'); await require('./helpers').menuGo(p, 'set'); await p.click('#dr-copy'); await p.waitForTimeout(100);
  console.log(await p.textContent('#dr-msg')); console.log(await p.evaluate(() => window.__clip));
  { const t = await p.evaluate(() => window.__clip) || ''; check(t.includes('■ 月經') && t.includes('週期長度：30 天') && t.includes('■ 體重') && t.includes('疲倦'), 'doctor summary sections'); }
  await p.locator('#dr-out').screenshot({ path: 'doctor.png' });
  console.log('errs', errs); await b.close();
})();
