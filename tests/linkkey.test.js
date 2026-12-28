// 捷徑安全碼: with a key set, links without it ask first; links with it run; repeats within 15 s run once.
const { chromium } = require('playwright');
const { page, check, menuGo, local } = require('./helpers');
(async () => {
  const PAGE = page();
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
  await ctx.addInitScript(() => { if (!sessionStorage.getItem('s')) { sessionStorage.setItem('s', '1'); localStorage.setItem('dailyRecord._profile', JSON.stringify({ sex: 'f' })); } });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  await p.route('**/*', (r) => local(r.request().url()) ? r.continue() : r.abort());
  const water = () => p.evaluate(() => { const d = JSON.parse(JSON.stringify(Object.fromEntries(Object.keys(localStorage).filter((k) => k.startsWith('dailyRecord.day.')).map((k) => [k.slice(16), JSON.parse(localStorage.getItem(k))]))) || '{}'); return Object.values(d).reduce((a, r) => a + (r.water || 0), 0); });
  // no key: link runs; a second one right away is ignored
  await p.goto(PAGE + '#water'); await require('./helpers').ready(p);
  check(await water() === 1, 'without a key the link runs');
  await p.goto(PAGE + '#water'); await require('./helpers').ready(p);
  check(await water() === 1, 'repeat within 15 s ignored');
  // set a key
  await p.click('#menubtn'); await menuGo(p, 'set'); await require('./helpers').openData(p); await p.click('#linkkey summary'); await p.click('#lk-make'); await p.waitForTimeout(200);
  const key = await p.evaluate(() => profile.linkKey);
  check(/^[a-z0-9]{6}$/.test(key) && (await p.inputValue('#lk-urls')).includes('#sleep-' + key), 'key made and URLs shown');
  await p.evaluate(() => localStorage.removeItem('dailyRecord.lastLink'));
  // a link without the key asks
  await p.goto(PAGE + '#water'); await require('./helpers').ready(p);
  check(await p.isVisible('#linkask') && await water() === 1, 'keyless link asks first');
  await p.click('#linkask-no'); check(await water() === 1, '不要 adds nothing');
  // with the key it runs
  await p.goto(PAGE + '#water-' + key); await require('./helpers').ready(p);
  check(await water() === 2 && !(await p.isVisible('#linkask')), 'link with the key runs');
  console.log('errs', errs); check(!errs.length, 'no page errors'); await b.close();
})();
