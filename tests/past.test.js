const { chromium } = require('playwright');
(async () => {
  const PAGE = require('./helpers').page();
  const b = await chromium.launch();
  for (const scheme of ['light', 'dark']) {
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, colorScheme: scheme });
  await ctx.addInitScript(() => {
    const RD = Date; window.__now = new RD(2026, 11, 25, 12, 27).getTime();
    class FD extends RD { constructor(...a) { super(...(a.length ? a : [window.__now])); } static now() { return window.__now; } }
    window.Date = FD;
    if (!localStorage.getItem('seeded')) { localStorage.setItem('seeded', '1');
      localStorage.setItem('dailyRecord.days', JSON.stringify({
        '2026-12-25': { date: '2026-12-25', sleep: { bed: '01:26', wake: '10:26', quality: 3, wakeups: 1 }, meals: [{ type: '早餐', food: '蛋餅', nut: { kcal: 350, protein: 12, carbs: 1, fat: 10, fiber: 0, sodium: 300 } }, { type: '午餐', food: '黑胡椒牛裡脊、菠菜、白飯' }], water: 3, health: { mood: 3, energy: 2, weight: 42.8, symptoms: ['疲倦'] } },
        '2026-12-24': { date: '2026-12-24', sleep: { bed: '00:30', wake: '08:00', nap: 40, naps: [{ start: '18:30', end: '19:10', min: 40 }], note: '有點熱' }, meals: [], water: 0, health: { workout: 'A', exercise: 45, sets: { '伏地挺身': '3x10' }, symptoms: [] }, period: { flow: 2, pain: 1 } },
        '2026-12-20': { date: '2026-12-20', meals: [{ type: '晚餐', food: '火鍋' }], water: 5, health: { symptoms: [] } } })); }
  });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.route('**/*', r => require('./helpers').local(r.request().url()) ? r.continue() : r.abort());
  await p.goto(PAGE); await require('./helpers').ready(p);
  await p.click('#menubtn'); await require('./helpers').menuGo(p, 'past'); await p.waitForTimeout(200);
  const dump = async () => p.evaluate(() => [...document.querySelectorAll('#pastlist .day')].map(d => d.innerText.replace(/\n/g, ' | ')));
  if (scheme === 'light') {
    console.log('datebar hidden:', await p.isHidden('#datebar'), 'savebar hidden:', await p.isHidden('#savebar'), 'home tiles hidden:', await p.isHidden('.tiles'));
    console.log('SLEEP stats:', await p.innerText('#past-stats').then(t => t.replace(/\n/g, ' ')), '\n ', (await dump()).join('\n  '));
  }
  await p.screenshot({ path: `past-sleep-${scheme}.png`, fullPage: true });
  await p.click('[data-past="food"]');
  if (scheme === 'light') console.log('FOOD stats:', await p.innerText('#past-stats').then(t => t.replace(/\n/g, ' ')), '\n ', (await dump()).join('\n  '));
  await p.click('[data-past="body"]');
  if (scheme === 'light') console.log('BODY stats:', await p.innerText('#past-stats').then(t => t.replace(/\n/g, ' ')), '\n ', (await dump()).join('\n  '));
  await p.screenshot({ path: `past-body-${scheme}.png`, fullPage: true });
  if (scheme === 'light') {
    await p.locator('#pastlist .day').last().click(); await p.waitForTimeout(200);
    console.log('click ->', await p.evaluate(() => document.getElementById('view-day').dataset.show), await p.inputValue('#date'), 'past hidden:', await p.isHidden('#view-past'));
    await p.click('#menubtn'); await require('./helpers').menuGo(p, 'past');
    console.log('remembered cat:', await p.evaluate(() => document.querySelector('[data-past][aria-selected="true"]').dataset.past));
    await p.reload(); await require('./helpers').ready(p); console.log('reload on past:', await p.isVisible('#view-past'), 'items:', (await dump()).length);
    console.log('scrollWidth:', await p.evaluate(() => document.documentElement.scrollWidth));
  }
  console.log(scheme, 'errs', errs);
  await ctx.close();
  }
  await b.close();
})();
