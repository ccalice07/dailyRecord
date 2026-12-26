const { chromium } = require('playwright');
(async () => {
  const PAGE = require('./helpers').page();
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
  await ctx.addInitScript(() => {
    const RD = Date; window.__now = new RD(2026, 11, 6, 9, 0).getTime();
    class FD extends RD { constructor(...a) { super(...(a.length ? a : [window.__now])); } static now() { return window.__now; } }
    window.Date = FD;
  });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.route('**/*', r => require('./helpers').local(r.request().url()) ? r.continue() : r.abort());
  await p.goto(PAGE); await require('./helpers').ready(p);
  const at = (h, m) => p.evaluate(([h, m]) => { window.__now = new Date(2026, 11, 6, h, m).getTime(); }, [h, m]);
  const hash = async (h) => { await p.evaluate((h) => { location.hash = h; }, h); await p.waitForTimeout(400); };
  console.log('cancel hidden at start:', await p.isHidden('#stamp-cancel'));
  await at(9, 33); await hash('#sleep');
  console.log('morning sleep:', await p.textContent('#stamplast'), '| bad:', await p.evaluate(() => document.getElementById('stamplast').classList.contains('bad')), '| cancel visible:', await p.isVisible('#stamp-cancel'));
  await p.locator('section.sleep').screenshot({ path: 'cancel.png' });
  await p.click('#stamp-cancel'); await p.waitForTimeout(300);
  console.log('after cancel: open=', await p.evaluate(() => localStorage.getItem('dailyRecord.sleepStart')), '| cancel hidden:', await p.isHidden('#stamp-cancel'), '|', await p.textContent('#stamplast'));
  await at(10, 0); await p.click('#stamp-wake'); await p.waitForTimeout(300);
  console.log('wake after cancel:', await p.textContent('#stamplast'));
  await at(23, 50); await hash('#sleep');
  console.log('night sleep:', await p.textContent('#stamplast'), '| bad:', await p.evaluate(() => document.getElementById('stamplast').classList.contains('bad')), '| errs', errs);
  await b.close();
})();
