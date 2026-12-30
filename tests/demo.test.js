// 示範模式: #demo shows 60 days of made-up data, edits work, and nothing reaches storage or the account.
const { chromium } = require('playwright');
const { page, check, menuGo, local } = require('./helpers');
(async () => {
  const PAGE = page();
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
  let dbUsed = false;
  await ctx.exposeFunction('__dbUsed', () => { dbUsed = true; });
  await ctx.addInitScript(() => { window.claude = { use: async (n) => { if (n === 'db' || n === 'user') window.__dbUsed(); return null; } }; });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  await p.route('**/*', (r) => local(r.request().url()) ? r.continue() : r.abort());
  // empty journal: the demo card is offered
  await p.goto(PAGE); await require('./helpers').ready(p);
  check(await p.isVisible('#demo-card'), 'demo offered on an empty journal');
  const keysBefore = await p.evaluate(() => Object.keys(localStorage));
  dbUsed = false;
  await p.click('#demo-go'); await p.waitForTimeout(800);
  check(await p.isVisible('#demobar'), 'demo banner shown');
  check(await p.evaluate(() => days.size) === 60, '60 demo days');
  check(!(await p.isVisible('#sex-ask')) && !(await p.isVisible('#demo-card')), 'no first-run prompts in demo');
  await p.click('#menubtn'); await menuGo(p, 'past'); await p.waitForTimeout(300);
  check((await p.innerText('#view-past')).length > 200, 'past records drawn');
  await p.click('#menubtn'); await menuGo(p, 'body');
  await p.locator('#mood button').nth(4).click(); await p.waitForTimeout(1500);
  const stored = await p.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith('dailyRecord.') && !['dailyRecord.page', 'dailyRecord.theme', 'dailyRecord.errors'].includes(k)), keysBefore).then((a) => a.filter((k) => !keysBefore.includes(k)));
  check(stored.length === 0, 'nothing written to storage: ' + stored.join(','));
  check(!dbUsed, 'real account never opened');
  check(await p.evaluate(() => localStorage.getItem('dailyRecord._schema')) === JSON.stringify({ v: 1 }) && await p.evaluate(() => !Object.keys(localStorage).some((k) => k.startsWith('dailyRecord.day.'))), 'stored data unchanged');
  // the body composition card and the nutrition totals read these fields; other names show up as blanks and zeros
  check(await p.evaluate(() => demoMeta(true)._inbody.entries.every((e) => e.smm > 0 && e.fatMass > 0 && e.pbf > 0)), 'demo body composition uses the field names the app reads');
  check(await p.evaluate(() => [...days.values()].every((d) => d.meals.every((m) => m.nut.fiber > 0 && m.nut.sodium > 0))), 'demo meals have fiber and sodium');
  // switching the language reloads the page and must stay in the demo, male version included
  for (const [hash, sex] of [['#demo', 'f'], ['#demo-m', 'm']]) {
    const q = await ctx.newPage(); await q.route('**/*', (r) => local(r.request().url()) ? r.continue() : r.abort());
    await q.goto(PAGE + hash); await require('./helpers').ready(q);
    await q.click('#menubtn'); await Promise.all([q.waitForEvent('load'), q.click('[data-lang-set="en"]')]); await require('./helpers').ready(q);
    check(await q.isVisible('#demobar') && await q.evaluate(() => days.size === 60 && profile.sex) === sex, hash + ' stays in the demo after switching language');
    await q.evaluate(() => localStorage.removeItem('dailyRecord.lang')); await q.close();
  }
  await p.click('#demo-exit'); await p.waitForTimeout(600);
  check(!(await p.isVisible('#demobar')) && await p.evaluate(() => days.size) === 0, 'leaving demo returns to the empty journal');
  console.log('errs', errs); check(!errs.length, 'no page errors'); await b.close();
})();
