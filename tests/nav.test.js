const { chromium } = require('playwright');
const { check } = require('./helpers');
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
      localStorage.setItem('dailyRecord.days', JSON.stringify({ '2026-12-25': { date: '2026-12-25', sleep: { bed: '01:26', wake: '10:26' }, meals: [{ type: '早餐', food: '蛋', nut: { kcal: 150, protein: 12, carbs: 1, fat: 10, fiber: 0, sodium: 300 } }], water: 3, health: { mood: 3, energy: 2, weight: 42.8, symptoms: ['疲倦'] } },
        '2026-12-20': { date: '2026-12-20', sleep: { bed: '00:00', wake: '07:00' }, meals: [], water: 0, health: { symptoms: [] } } })); }
  });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.route('**/*', r => require('./helpers').local(r.request().url()) ? r.continue() : r.abort());
  await p.goto(PAGE); await p.waitForTimeout(600);
  const vis = async () => (await p.evaluate(() => [...document.querySelectorAll('#view-day > [data-page]')].filter(e => getComputedStyle(e).display !== 'none').map(e => e.className))).join(',');
  if (scheme === 'light') {
    console.log('home visible:', await vis());
    console.log('tiles:', await p.textContent('#h-sleep-big'), '|', await p.textContent('#h-sleep-sub'), '|', await p.textContent('#h-food-big'), await p.textContent('#h-food-sub'), await p.textContent('#h-water'), '|', await p.textContent('#h-body-big'), await p.textContent('#h-body-sub'));
  }
  await p.screenshot({ path: `home-${scheme}.png` });
  await p.click('#menubtn'); await p.waitForTimeout(250);
  await p.screenshot({ path: `menu-${scheme}.png` });
  if (scheme === 'light') {
    console.log('menu items:', await p.locator('#menu button').count(), '| hints:', await p.textContent('#m-sleep'), '/', await p.textContent('#m-food'), '/', await p.textContent('#m-body'));
    await p.keyboard.press('Escape'); console.log('esc closes:', await p.isHidden('#menu'));
    check(await p.isHidden('#menu'), 'Escape closes menu');
    await p.click('#menubtn'); await p.click('#savebar', { position: { x: 20, y: 20 } }); console.log('outside closes:', await p.isHidden('#menu'));
    await p.click('#menubtn'); await p.click('#menu [data-go="food"]'); console.log('food page:', await vis(), '| title:', await p.textContent('h1'));
    await p.screenshot({ path: 'food-page.png' });
    await p.click('#menubtn'); await p.click('#menu [data-go="sleep"]'); await p.fill('#bed', '00:30');
    console.log('sleep page dirty msg:', await p.textContent('#savemsg'));
    await p.click('#menubtn'); await p.click('#menu [data-go="home"]'); console.log('home updated:', await p.textContent('#h-sleep-big'), await p.textContent('#h-sleep-sub'));
    await p.waitForTimeout(1300);
    await p.click('.tile.h'); console.log('tile -> body:', await vis());
    check(await p.evaluate(() => document.getElementById('view-day').dataset.show) === 'body', 'tile opens body page');
    await p.evaluate(() => { location.hash = '#sleep'; }); await p.waitForTimeout(400); console.log('#sleep -> page:', await p.evaluate(() => document.getElementById('view-day').dataset.show), '| state:', await p.textContent('#stamplast'));
    await p.click('#stamp-cancel'); await p.waitForTimeout(200);
    await p.evaluate(() => { location.hash = '#water'; }); await p.waitForTimeout(400); console.log('#water -> page:', await p.evaluate(() => document.getElementById('view-day').dataset.show), '| water:', await p.textContent('#h-water'));
    await p.evaluate(() => { location.hash = '#report'; }); await p.waitForTimeout(400); console.log('#report hist visible:', await p.isVisible('#view-hist'), '| datebar hidden:', await p.isHidden('#datebar'));
    check(await p.isVisible('#view-hist') && await p.isHidden('#datebar'), '#report opens 週報');
    await p.click('#menubtn'); await p.click('#menu [data-go="body"]');
    check(await p.evaluate(() => document.activeElement.id) === 'apptitle', 'focus moves to the page heading');
    check(await p.title() === '身體狀況・健康日誌', 'document title names the page');
    await p.reload(); await p.waitForTimeout(500); console.log('restore page:', await p.evaluate(() => document.getElementById('view-day').dataset.show));
    console.log('scrollWidth:', await p.evaluate(() => document.documentElement.scrollWidth));
    check((await p.evaluate(() => document.documentElement.scrollWidth)) <= 390, 'no sideways scrolling');
  }
  console.log(scheme, 'errs', errs);
  await ctx.close();
  }
  await b.close();
})();
