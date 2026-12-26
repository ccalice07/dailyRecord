const { chromium } = require('playwright');
const { check } = require('./helpers');
(async () => {
  const PAGE = require('./helpers').page();
  const b = await chromium.launch();
  // 1) local mode
  let ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
  let p = await ctx.newPage(); let errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.route('**/*', r => require('./helpers').local(r.request().url()) ? r.continue() : r.abort());
  await p.goto(PAGE); await require('./helpers').ready(p);
  const ls = () => p.evaluate(() => JSON.parse(JSON.stringify(Object.fromEntries(Object.keys(localStorage).filter((k) => k.startsWith('dailyRecord.day.')).map((k) => [k.slice(16), JSON.parse(localStorage.getItem(k))]))) || '{}'));
  const today = await p.inputValue('#date');
  console.log('start msg:', await p.textContent('#savemsg'), '| retry hidden:', await p.isHidden('#save'));
  await p.click('#menubtn'); await p.click('#menu [data-go="body"]');
  await p.fill('#weight', '43.2'); console.log('typing msg:', await p.textContent('#savemsg'));
  await p.waitForTimeout(400); console.log('saved before 1s?', !!(await ls())[today]);
  await p.waitForTimeout(900); console.log('saved after 1s:', (await ls())[today]?.health?.weight, '|', await p.textContent('#savemsg'));
  check((await ls())[today]?.health?.weight === 43.2, 'auto-saved after 1s');
  await p.click('#mood button:nth-child(4)').catch(async () => { await p.locator('[id*="mood"] button').nth(3).click(); });
  await p.click('#prev'); await p.waitForTimeout(300);
  console.log('mood saved on day switch:', (await ls())[today]?.health?.mood, '| now on', await p.inputValue('#date'));
  await p.click('#next'); await p.waitForTimeout(200);
  await p.fill('#weight', ''); await p.locator('[id*="mood"] button').nth(3).click(); await p.waitForTimeout(1300);
  console.log('cleared day removed:', !(await ls())[today], '|', await p.textContent('#savemsg'));
  // edit during save keeps later edit
  await p.fill('#weight', '44'); await p.waitForTimeout(1100); await p.fill('#weight', '44.5'); await p.waitForTimeout(1300);
  console.log('last edit kept:', (await ls())[today]?.health?.weight);
  // visibility hidden flush
  await p.fill('#weight', '45'); await p.evaluate(() => { Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true }); document.dispatchEvent(new Event('visibilitychange')); });
  await p.waitForTimeout(100); console.log('flushed on hide:', (await ls())[today]?.health?.weight);
  console.log('local errs', errs); await ctx.close();

  // 2) db mode with failing writes then recovery
  ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
  await ctx.addInitScript(() => {
    window.__fail = true; window.__w = {};
    const col = () => ({ orderBy() { return this; }, limit() { return this; },
      doc: (id) => ({ get: async () => ({ exists: false, data: () => ({}) }), set: async (d) => { if (window.__fail && !id.startsWith('_')) throw new Error('net'); window.__w[id] = d; }, delete: async () => {} }),
      onSnapshot: (cb) => { setTimeout(() => cb({ docs: [], metadata: { fromCache: false } }), 50); return () => {}; } });
    window.claude = { use: async (n) => n === 'db' ? { collection: col } : n === 'user' ? { id: async () => 'u1', can: async () => true } : null };
  });
  p = await ctx.newPage(); errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.route('**/*', r => require('./helpers').local(r.request().url()) ? r.continue() : r.abort());
  await p.goto(PAGE); await require('./helpers').ready(p);
  await p.click('#menubtn'); await p.click('#menu [data-go="sleep"]');
  await p.fill('#bed', '01:00'); await p.waitForTimeout(1300);
  console.log('fail msg:', await p.textContent('#savemsg'), '| retry visible:', await p.isVisible('#save'));
  check(await p.isVisible('#save'), 'retry button on failed save');
  await p.evaluate(() => { window.__fail = false; }); await p.waitForTimeout(5200);
  console.log('auto retry:', JSON.stringify(Object.values(await p.evaluate(() => window.__w)).map(d => d.sleep)), '|', await p.textContent('#savemsg'), '| retry hidden:', await p.isHidden('#save'));
  await p.evaluate(() => { window.__fail = true; }); await p.fill('#wake', '08:00'); await p.waitForTimeout(1300);
  await p.evaluate(() => { window.__fail = false; }); await p.click('#save'); await p.waitForTimeout(300);
  console.log('manual retry:', JSON.stringify(Object.values(await p.evaluate(() => window.__w)).map(d => d.sleep)), '|', await p.textContent('#savemsg'));
  console.log('db errs', errs);
  await b.close();
})();
