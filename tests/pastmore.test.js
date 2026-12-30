// 過往記錄: only the latest 7 days by default; 「查看更早的記錄」 expands the rest in place and collapses again.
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
  check(await p.innerText('#past-more') === '查看更早的記錄（還有 13 天）' && await p.getAttribute('#past-more', 'aria-expanded') === 'false', 'button says how many more');
  check(!(await p.$('#past-older-h')), 'no older heading before expanding');
  await p.click('#past-more'); await p.waitForTimeout(150);
  check(await n() === 20, 'expanded: all 20 days');
  check((await p.innerText('#past-older-h')).includes('更早的記錄（13 天）'), 'heading between recent and older');
  check(await p.evaluate(() => { const h = document.getElementById('past-older-h'); return h.previousElementSibling.matches('.day:not(.older)') && h.nextElementSibling.matches('.day.older'); }), 'heading sits after the 7th day');
  check(await p.evaluate(() => document.activeElement.matches('#pastlist .day.older')), 'focus moves to the first older day');
  check(await p.innerText('#past-more') === '收起，只看最近 7 天' && await p.getAttribute('#past-more', 'aria-expanded') === 'true', 'button now collapses');
  await p.screenshot({ path: 'pastmore.png' });
  await p.click('#past-more'); await p.waitForTimeout(150);
  check(await n() === 7 && await p.evaluate(() => document.activeElement.id) === 'past-more', 'collapsed back to 7, focus on the button');
  // expand, then re-render (e.g. after a save) keeps it expanded; switching category resets to 7
  await p.click('#past-more'); await p.evaluate(() => renderPast());
  check(await n() === 20, 'stays expanded on re-render');
  await p.click('[data-past="sleep"]'); await p.waitForTimeout(100);
  check(await n() === 1 && await p.isHidden('#past-more'), 'sleep: 1 day, no button');
  await p.click('[data-past="body"]'); await p.waitForTimeout(100);
  check(await n() === 7, 'switching category resets to 7');
  // tapping an older day still opens it
  await p.click('#past-more'); await p.click('#pastlist .day.older >> nth=0'); await p.waitForTimeout(200);
  check(await p.inputValue('#date').then((v) => v === '2026-12-16' || v === '12/16/2026' || v.includes('2026')) && await p.isHidden('#view-past'), 'older day opens');
  check(!errs.length, 'no page errors ' + errs.join(' | '));
  await b.close();
})().catch((e) => { console.error(e); process.exit(1); });
