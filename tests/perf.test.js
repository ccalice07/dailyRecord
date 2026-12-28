// Typing does not redraw 首頁 or the charts on every key; they catch up when their page opens.
const { chromium } = require('playwright');
const { page, check, local } = require('./helpers');
(async () => {
  const PAGE = page(); const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  await p.route('**/*', (r) => local(r.request().url()) ? r.continue() : r.abort());
  await p.goto(PAGE); await require('./helpers').ready(p);
  await p.click('.tile[data-go="sleep"]');
  await p.evaluate(() => {
    window.__n = { home: 0, chart: 0 };
    const ph = window.paintHome; window.paintHome = function () { window.__n.home++; return ph.apply(this, arguments); };
    const ob = new MutationObserver(() => window.__n.chart++); ob.observe(document.getElementById('chart'), { childList: true });
  });
  await p.locator('#sleepnote').pressSequentially('睡前滑手機太久了', { delay: 30 });
  await p.waitForFunction(() => document.getElementById('savemsg').textContent === '已自動儲存 ✓');
  const n = await p.evaluate(() => window.__n);
  check(n.home === 0, '首頁 not drawn while on 睡眠: ' + n.home);
  check(n.chart === 0, 'chart not redrawn while on 睡眠: ' + n.chart);
  await p.click('#tabbar [data-go="home"]'); await p.waitForTimeout(100);
  check(await p.evaluate(() => window.__n.home) >= 1, '首頁 drawn when opened');
  await p.click('#tabbar [data-go="past"]'); await p.waitForTimeout(200);
  check(await p.evaluate(() => window.__n.chart) >= 1 && await p.locator('#chart svg').count() === 1, 'chart drawn when 過往記錄 opens');
  // on 首頁, a burst of changes paints at most once per frame
  await p.click('#tabbar [data-go="home"]');
  const burst = await p.evaluate(async () => { const s = window.__n.home; for (let i = 0; i < 30; i++) paintSave(); await new Promise((r) => requestAnimationFrame(() => setTimeout(r, 0))); return window.__n.home - s; });
  check(burst === 1, '30 saves on 首頁 → 1 paint: ' + burst);
  check(!errs.length, 'no page errors: ' + errs.join(' | '));
  await b.close();
})();
