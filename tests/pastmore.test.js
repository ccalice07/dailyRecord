// 過往記錄: only the latest 7 days; 「查看更早的記錄」 opens 更早的記錄, a page of the older days grouped by month.
const { chromium } = require('playwright');
const H = require('./helpers');
const { check, ready } = H;
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
  await ctx.clock.install({ time: new Date('2026-12-30T20:00:00') });
  await ctx.addInitScript(() => {
    if (sessionStorage.getItem('seeded')) return; sessionStorage.setItem('seeded', '1');
    localStorage.setItem('dailyRecord.pastCat', 'body');
    for (let i = 0; i < 20; i++) { const d = new Date('2026-12-30T12:00:00'); d.setDate(d.getDate() - i * 2); const k = d.toISOString().slice(0, 10);
      localStorage.setItem('dailyRecord.day.' + k, JSON.stringify({ date: k, updatedAt: k + 'T12:00:00Z', health: { mood: 4, weight: 43 + i / 10, symptoms: [] } })); }
    // two days with only sleep: not in the 身體狀況 list
    localStorage.setItem('dailyRecord.day.2026-12-29', JSON.stringify({ date: '2026-12-29', updatedAt: '2026-12-29T12:00:00Z', sleep: { bed: '23:00', wake: '07:00' } }));
  });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  await p.route('**/*', (r) => H.local(r.request().url()) ? r.continue() : r.abort());
  await p.goto(H.page()); await ready(p); await p.evaluate(() => show('past')); await p.waitForTimeout(200);
  const n = () => p.$$eval('#pastlist .day', (x) => x.length);
  check(await n() === 7, '7 days by default (got ' + await n() + ')');
  check((await p.innerText('#pastlist .day >> nth=0')).includes('12 月 30 日'), 'newest first');
  check(await p.innerText('#past-more') === '查看更早的記錄（還有 13 天）', 'button says how many more');
  await p.click('#past-more'); await p.waitForTimeout(150);
  check(await p.isVisible('#view-older') && await p.isHidden('#view-past'), 'opens the 更早的記錄 page');
  check(await p.innerText('#pagename') === '更早的記錄' && await p.innerText('#older-h') === '更早的身體狀況記錄（13 天）', 'title and heading name the category and count');
  check(await p.getAttribute('#tabbar [data-go="past"]', 'aria-current') === 'page', 'bottom bar still marks 過往記錄');
  const ol = await p.$$eval('#olderlist > *', (x) => x.map((e) => e.matches('.older-month') ? e.textContent : e.dataset.d));
  check(ol.length === 15 && ol[0] === '2026 年 12 月' && ol[1] === '2026-12-16' && ol.includes('2026 年 11 月') && ol[ol.length - 1] === '2026-11-22', 'older days grouped by month: ' + ol.join(','));
  await p.screenshot({ path: 'pastmore.png' });
  // open an older day, then come back to the same place
  await p.evaluate(() => window.scrollTo(0, 400)); await p.waitForTimeout(100);
  const y0 = await p.evaluate(() => scrollY);
  await p.click('#olderlist .day[data-d="2026-11-30"]'); await p.waitForTimeout(200);
  check(await p.isHidden('#view-older') && await p.evaluate(() => cur) === '2026-11-30' && await p.isVisible('#older-return'), 'older day opens, with ← 回更早的記錄');
  await p.click('#older-return'); await p.waitForTimeout(200);
  check(await p.isVisible('#view-older') && Math.abs(await p.evaluate(() => scrollY) - y0) < 5 && await p.evaluate(() => document.activeElement.dataset.d) === '2026-11-30', 'back: same scroll position, focus on that day');
  await p.click('#olderlist .day[data-d="2026-11-30"]'); await p.waitForTimeout(200);
  await p.goBack(); await p.waitForTimeout(250);
  check(await p.isVisible('#view-older'), 'phone back also returns to 更早的記錄');
  await p.goBack(); await p.waitForTimeout(250);
  check(await p.isVisible('#view-past'), 'back again: 過往記錄');
  await p.click('#past-more'); await p.click('#older-back'); await p.waitForTimeout(150);
  check(await p.isVisible('#view-past') && await p.$$eval('#pastlist .day', (x) => x.length) === 7, '← 回過往記錄');
  // way back disappears once you go somewhere else
  await p.click('#past-more'); await p.click('#olderlist .day >> nth=0'); await p.click('#tabbar [data-go="home"]'); await p.waitForTimeout(150);
  await p.evaluate(() => show('body')); check(await p.isHidden('#older-return'), 'way back gone after leaving');
  await p.evaluate(() => show('past')); await p.waitForTimeout(100);
  await p.click('[data-past="sleep"]'); await p.waitForTimeout(100);
  check(await n() === 1 && await p.isHidden('#past-more'), 'sleep: 1 day, no button');
  await p.click('[data-past="body"]');
  check(!errs.length, 'no page errors ' + errs.join(' | '));
  await b.close();
})().catch((e) => { console.error(e); process.exit(1); });
