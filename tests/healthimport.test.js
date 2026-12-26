// Apple 健康 import: paste box and #hk= link fill missing sleep without overwriting manual entries.
const { chromium } = require('playwright');
const { page, check, menuGo, local } = require('./helpers');
(async () => {
  const PAGE = page();
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
  await ctx.addInitScript(() => {
    if (sessionStorage.getItem('seeded')) return; sessionStorage.setItem('seeded', '1');
    localStorage.setItem('dailyRecord.days', JSON.stringify({ '2026-12-23': { date: '2026-12-23', sleep: { bed: '00:30', wake: '08:00' } } }));
    localStorage.setItem('dailyRecord._profile', JSON.stringify({ sex: 'f' }));
  });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  await p.route('**/*', (r) => local(r.request().url()) ? r.continue() : r.abort());
  await p.goto(PAGE); await require('./helpers').ready(p);
  await p.click('#menubtn'); await menuGo(p, 'sleep');
  await p.click('#hk summary');
  await p.fill('#hk-in', ['2026-12-22 23:00,2026-12-23 06:00,核心', '2026-12-23 23:40,2026-12-24 07:30,核心', '2026-12-24 18:20,2026-12-24 19:05,核心'].join('\n'));
  await p.click('#hk-go'); await p.waitForTimeout(300);
  const msg = await p.textContent('#hk-msg');
  check(msg.includes('已匯入 1 晚睡眠、1 段小睡'), 'import message: ' + msg);
  const d = JSON.parse(await p.evaluate(() => JSON.stringify(Object.fromEntries(Object.keys(localStorage).filter((k) => k.startsWith('dailyRecord.day.')).map((k) => [k.slice(16), JSON.parse(localStorage.getItem(k))])))));
  check(d['2026-12-23'].sleep.bed === '00:30', 'manual sleep not overwritten');
  check(d['2026-12-24'].sleep.bed === '23:40' && d['2026-12-24'].sleep.wake === '07:30' && d['2026-12-24'].sleep.nap === 45, 'new night and nap imported');
  // same data again: nothing new
  await p.fill('#hk-in', '2026-12-23 23:40,2026-12-24 07:30'); await p.click('#hk-go'); await p.waitForTimeout(200);
  check((await p.textContent('#hk-msg')).includes('已經記過'), 'second import adds nothing');
  // via a Shortcut link
  await p.goto(PAGE + '#hk=' + encodeURIComponent('2026-12-24 23:10,2026-12-25 06:50,REM')); await require('./helpers').ready(p);
  const d2 = JSON.parse(await p.evaluate(() => JSON.stringify(Object.fromEntries(Object.keys(localStorage).filter((k) => k.startsWith('dailyRecord.day.')).map((k) => [k.slice(16), JSON.parse(localStorage.getItem(k))])))));
  check(d2['2026-12-25'] && d2['2026-12-25'].sleep.bed === '23:10', '#hk= link imports');
  // #hk without data opens the import box for pasting
  await p.goto(PAGE + '#hk'); await require('./helpers').ready(p);
  const hkOpen = await p.waitForFunction(() => document.getElementById('hk').open && document.activeElement.id === 'hk-in', null, { timeout: 3000 }).then(() => true, () => false);
  check(hkOpen, '#hk opens the paste box');
  console.log('errs', errs); check(!errs.length, 'no page errors'); await b.close();
})();
