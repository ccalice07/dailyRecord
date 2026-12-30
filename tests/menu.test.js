// ☰ menu holds the pages that are not in the bottom bar; 首頁／過往記錄／週報／設定 are only in the bottom bar.
const { chromium } = require('playwright');
const { page, check, local } = require('./helpers');
(async () => {
  const PAGE = page();
  const b = await chromium.launch();
  for (const scheme of ['light', 'dark']) {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, colorScheme: scheme });
    const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
    await p.route('**/*', (r) => local(r.request().url()) ? r.continue() : r.abort());
    await p.goto(PAGE); await require('./helpers').ready(p);
    await p.click('#menubtn');
    const items = await p.$$eval('#menu [data-go]', (bs) => bs.map((x) => x.dataset.go));
    check(items.join() === 'sleep,food,nb,body,ai,plan', 'menu items: ' + items);
    const tabs = await p.$$eval('#tabbar [data-go]', (bs) => bs.map((x) => x.dataset.go));
    check(tabs.join() === 'home,past,hist,set', 'bottom bar: ' + tabs);
    await p.locator('#menu').screenshot({ path: 'menu-' + scheme + '.png' });
    for (const pg of items) {
      if (await p.isHidden('#menu')) await p.click('#menubtn');
      await p.click('#menu [data-go="' + pg + '"]');
      check(await p.isHidden('#menu') && await p.evaluate(() => document.body.dataset.page) === pg, pg + ' opens and menu closes');
      await p.click('#menubtn');
      check(await p.getAttribute('#menu [data-go="' + pg + '"]', 'aria-current') === 'page', pg + ' marked current');
      await p.keyboard.press('Escape');
    }
    check(await p.isHidden('#menu'), 'Escape closes menu');
    await p.goto(PAGE + '#report'); await p.reload(); await require('./helpers').ready(p);
    check(await p.isVisible('#view-hist'), '#report link still opens 週報');
    check(!errs.length, scheme + ' no page errors: ' + errs.join(' | ')); await ctx.close();
  }
  await b.close();
})();
