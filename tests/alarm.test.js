const { chromium } = require('playwright');
(async () => {
  const PAGE = require('./helpers').page();
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
  await ctx.addInitScript(() => {
    const RD = Date; window.__now = new RD(2026, 11, 5, 0, 50).getTime();
    class FD extends RD { constructor(...a) { super(...(a.length ? a : [window.__now])); } static now() { return window.__now; } }
    window.Date = FD;
  });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.route('**/*', r => require('./helpers').local(r.request().url()) ? r.continue() : r.abort());
  await p.goto(PAGE); await require('./helpers').ready(p);
  const at = (h, m) => p.evaluate(([h, m]) => { window.__now = new Date(2026, 11, 5, h, m).getTime(); }, [h, m]);
  const hash = async (h) => { await p.evaluate((h) => { location.hash = h; }, h); await p.waitForTimeout(400); };
  const sl = async () => JSON.stringify(JSON.parse(await p.evaluate(() => JSON.stringify(Object.fromEntries(Object.keys(localStorage).filter((k) => k.startsWith('dailyRecord.day.')).map((k) => [k.slice(16), JSON.parse(localStorage.getItem(k))])))))['2026-12-05'].sleep);
  await at(1, 0); await hash('#sleep');
  await at(6, 30); await hash('#wake'); console.log('alarm1:', await sl(), '|', await p.textContent('#stamplast'));
  await at(7, 15); await hash('#wake'); console.log('alarm2:', await sl(), '|', await p.textContent('#stamplast'));
  await at(8, 0); await hash('#wake'); console.log('alarm3:', await sl(), '|', await p.textContent('#stamplast'));
  await at(11, 30); await hash('#wake'); console.log('>3h:', await sl(), '|', await p.textContent('#stamplast'));
  // nap extension
  await at(14, 0); await hash('#sleep'); await at(14, 40); await hash('#wake'); await at(15, 0); await hash('#wake');
  console.log('nap:', await sl(), '|', await p.textContent('#stamplast'), '| errs', errs);
  await b.close();
})();
