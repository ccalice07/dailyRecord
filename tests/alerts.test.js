// 異常提醒 on the home page: 3 short nights in a row.
const { chromium } = require('playwright');
const { page, check, local } = require('./helpers');
(async () => {
  const PAGE = page();
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
  await ctx.addInitScript(() => {
    if (sessionStorage.getItem('s')) return; sessionStorage.setItem('s', '1');
    const k = (i) => { const d = new Date(); d.setDate(d.getDate() - i); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
    const o = {}; [0, 1, 2].forEach((i) => { o[k(i)] = { date: k(i), sleep: { bed: '02:00', wake: '06:00' } }; });
    localStorage.setItem('dailyRecord.days', JSON.stringify(o)); localStorage.setItem('dailyRecord._profile', JSON.stringify({ sex: 'm' }));
  });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  await p.route('**/*', (r) => local(r.request().url()) ? r.continue() : r.abort());
  await p.goto(PAGE); await require('./helpers').ready(p);
  check(await p.isVisible('#alerts') && (await p.textContent('#alerts')).includes('連續 3 晚睡不到 5 小時'), 'short-sleep alert shown');
  console.log('errs', errs); check(!errs.length, 'no page errors'); await b.close();
})();
