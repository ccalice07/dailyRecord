const { chromium } = require('playwright');
(async () => {
  const PAGE = require('./helpers').page();
  const b = await chromium.launch();
  for (const scheme of ['light', 'dark']) {
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, colorScheme: scheme });
  await ctx.addInitScript(() => {
    window.__calls = 0;
    const smp = { json: async () => { window.__calls++; return { kcal: 300, protein_g: 10, carbs_g: 30, fat_g: 12, fiber_g: 1, sodium_mg: 500, assumption: '一份' }; } };
    window.claude = { use: async (n) => n === 'sample' ? smp : n === 'user' ? { id: async () => 'u1', can: async () => false } : { collection: () => ({}) } };
    if (localStorage.getItem('seeded')) return; localStorage.setItem('seeded', '1');
    const t = new Date(), k = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
    const o = {}; for (let i = 1; i <= 10; i++) { const d = new Date(t); d.setDate(d.getDate() - i); const meals = [];
      if (i <= 5) meals.push({ type: '午餐', food: '便當', nut: { kcal: 650, protein: 25, carbs: 80, fat: 20, fiber: 4, sodium: 1200 } });
      if (i <= 3) meals.push({ type: '早餐', food: '蛋餅 ' });
      if (i === 7) meals.push({ type: '晚餐', food: '火鍋' });
      o[k(d)] = { date: k(d), meals, water: 2, health: { symptoms: [] } }; }
    localStorage.setItem('dailyRecord.days', JSON.stringify(o));
  });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.route('**/*', r => require('./helpers').local(r.request().url()) ? r.continue() : r.abort());
  await p.goto(PAGE); await p.waitForTimeout(700);
  await p.click('#menubtn'); await p.click('#menu [data-go="food"]'); await p.waitForTimeout(200);
  await p.screenshot({ path: `fav-${scheme}.png` });
  if (scheme === 'light') {
    console.log('favs:', (await p.$$eval('#favchips button', a => a.map(x => x.innerText.replace(/\n/g, ' ')))).join(' / '));
    const box = await p.locator('#w-plus').boundingBox(); console.log('water + in first screen:', box.y + box.height < 780, Math.round(box.y));
    await p.click('#w-plus'); console.log('water:', await p.textContent('#water'));
    await p.click('#favchips button >> nth=0'); await p.waitForTimeout(100);
    console.log('msg:', await p.textContent('#favmsg'), '| calls:', await p.evaluate(() => window.__calls), '| meals:', (await p.innerText('#meals')).replace(/\n/g, ' '));
    await p.click('#favchips button >> nth=1'); await p.waitForTimeout(300);
    console.log('after 蛋餅 calls:', await p.evaluate(() => window.__calls));
    await p.waitForTimeout(1200);
    const today = await p.inputValue('#date');
    console.log('saved:', JSON.stringify(JSON.parse(await p.evaluate(() => JSON.stringify(Object.fromEntries(Object.keys(localStorage).filter((k) => k.startsWith('dailyRecord.day.')).map((k) => [k.slice(16), JSON.parse(localStorage.getItem(k))])))))[today]?.meals?.map(m => [m.food, m.nut?.kcal])), '| msg:', await p.textContent('#savemsg'));
    await p.click('#menubtn'); await p.click('#menu [data-go="home"]'); console.log('home water:', await p.textContent('#h-water'));
    await p.evaluate(() => { localStorage.setItem('dailyRecord.days', '{}'); }); await p.reload(); await p.waitForTimeout(600);
    await p.click('#menubtn'); await p.click('#menu [data-go="food"]'); console.log('no favs hidden:', await p.isHidden('#favs'));
  }
  console.log(scheme, 'errs', errs);
  await ctx.close();
  }
  await b.close();
})();
