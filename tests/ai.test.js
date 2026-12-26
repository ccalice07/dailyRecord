const { chromium } = require('playwright');
(async () => {
  const PAGE = require('./helpers').page();
  const b = await chromium.launch();
  for (const scheme of ['light', 'dark']) {
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, colorScheme: scheme });
  await ctx.addInitScript(() => {
    if (!localStorage.getItem('seeded')) { localStorage.setItem('seeded', '1');
      const t = new Date(), k = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
      localStorage.setItem('dailyRecord.days', JSON.stringify({ [k(t)]: { date: k(t), sleep: { bed: '01:26', wake: '10:26' }, meals: [{ type: '早餐', food: '蛋餅' }], water: 3, health: { mood: 2, symptoms: [] } } })); }
    window.__calls = 0;
    const smp = { json: async (prompt) => { window.__calls++; window.__prompt = typeof prompt === 'string' ? prompt : ''; await new Promise(r => setTimeout(r, 300));
      return { summary: '這週睡得晚，但睡眠時數還可以。', sleep: ['平均入睡 01:26，試著提早 30 分鐘'], food: ['早餐蛋餅蛋白質偏少，加一杯無糖豆漿', '喝水 3 杯，目標 8 杯'], body: ['心情偏低，傍晚散步 20 分鐘'], tips: ['今晚 00:30 前上床', '下午再喝 3 杯水', '晚餐加一份魚或豆腐'], see_doctor: '' }; } };
    window.claude = { use: async (n) => n === 'sample' ? smp : n === 'user' ? { id: async () => 'u1', can: async () => false } : { collection: () => ({}) } };
  });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.route('**/*', r => require('./helpers').local(r.request().url()) ? r.continue() : r.abort());
  await p.goto(PAGE); await require('./helpers').ready(p);
  await p.click('#menubtn');
  if (scheme === 'light') console.log('menu hint:', await p.textContent('#m-ai'));
  await require('./helpers').menuGo(p, 'ai'); await p.waitForTimeout(100);
  if (scheme === 'light') console.log('during:', await p.textContent('#adv-msg'), '| btn disabled:', await p.isDisabled('#adv-btn'));
  await p.waitForTimeout(600);
  if (scheme === 'light') {
    console.log('calls:', await p.evaluate(() => window.__calls), '| prompt has sections:', await p.evaluate(() => window.__prompt.includes('"sleep"') && window.__prompt.includes('蛋餅')));
    console.log('advice:', (await p.innerText('#advice')).replace(/\n+/g, ' | '));
    console.log('datebar hidden:', await p.isHidden('#datebar'), '| hist still has advice card:', await p.evaluate(() => !!document.querySelector('#view-hist .advice-card')));
    await p.click('#menubtn'); console.log('menu hint after:', await p.textContent('#m-ai'));
    await p.click('#tabbar [data-go="home"]'); await p.click('#menubtn'); await require('./helpers').menuGo(p, 'ai'); await p.waitForTimeout(500);
    console.log('reopen same day calls:', await p.evaluate(() => window.__calls));
    await p.click('#adv-btn'); await p.waitForTimeout(500); console.log('manual regenerate calls:', await p.evaluate(() => window.__calls));
    await p.reload(); await require('./helpers').ready(p); console.log('reload on ai page calls (no auto):', await p.evaluate(() => window.__calls), '| advice visible:', await p.isVisible('#advice'));
  }
  await p.screenshot({ path: `ai-${scheme}.png`, fullPage: true });
  console.log(scheme, 'errs', errs);
  await ctx.close();
  }
  await b.close();
})();
