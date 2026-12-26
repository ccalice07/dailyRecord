// Wide screens: 過往記錄 and 週報 become two columns; phones keep one column with no sideways scrolling.
const { chromium } = require('playwright');
const { page, check, menuGo } = require('./helpers');
(async () => {
  const PAGE = page();
  const b = await chromium.launch();
  for (const [w, h] of [[1280, 900], [390, 844]]) {
    const ctx = await b.newContext({ viewport: { width: w, height: h } });
    await ctx.addInitScript(() => {
      if (Object.keys(localStorage).some((k) => k.startsWith('dailyRecord.day.'))) return;
      const t = new Date(), k = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
      const o = {}; for (let i = 0; i < 20; i++) { const d = new Date(t); d.setDate(d.getDate() - i);
        o[k(d)] = { date: k(d), sleep: { bed: '00:30', wake: i % 2 ? '07:00' : '08:30' }, water: 5, meals: [{ type: '午餐', food: '便當', nut: { kcal: 650, protein: 25, carbs: 80, fat: 20, fiber: 4, sodium: 1200 } }], health: { mood: 3 + (i % 2), weight: 43 + i / 20, symptoms: [] } }; }
      localStorage.setItem('dailyRecord.days', JSON.stringify(o));
    });
    const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
    await p.route('**/*', (r) => require('./helpers').local(r.request().url()) ? r.continue() : r.abort());
    await p.goto(PAGE); await require('./helpers').ready(p);
    const box = (s) => p.locator(s).first().boundingBox();
    await p.click('#menubtn'); await menuGo(p, 'past'); await p.click('[data-past="sleep"]'); await p.waitForTimeout(200);
    const ex = await box('.past-extra[data-cat="sleep"]'), li = await box('#pastlist');
    if (w > 900) {
      check(li.x > ex.x + ex.width - 1 && Math.abs(li.y - ex.y) < 40, 'wide: sleep chart left, list right');
      await p.click('[data-past="food"]'); await p.waitForTimeout(200);
      const st = await box('#past-stats'), l2 = await box('#pastlist');
      check(Math.abs(l2.width - st.width) < 2, 'wide: food list uses full width (no chart column)');
      await p.click('[data-past="sleep"]'); await p.screenshot({ path: 'wide-past.png' });
      await p.click('#menubtn'); await menuGo(p, 'hist'); await p.waitForTimeout(200);
      const t = await box('#rp-table'), btn = await box('#rp-btn');
      check(btn.y >= t.y + t.height - 1 && await p.evaluate(() => getComputedStyle(document.getElementById('rp-table')).columnCount) === '2', 'wide: report table in two columns, Claude button below');
      await p.screenshot({ path: 'wide-hist.png' });
    } else {
      check(Math.abs(li.x - ex.x) < 2 && li.y > ex.y, 'phone: one column');
    }
    check((await p.evaluate(() => document.documentElement.scrollWidth)) <= w, w + 'px: no sideways scrolling');
    console.log(w, 'errs', errs); await ctx.close();
  }
  await b.close();
})();
