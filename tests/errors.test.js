// reportError: a failed settings save shows a toast and lands in 錯誤紀錄.
const { chromium } = require('playwright');
const { page, check, menuGo, local } = require('./helpers');
(async () => {
  const PAGE = page();
  const b = await chromium.launch();
  const p = await (await b.newContext({ viewport: { width: 390, height: 844 } })).newPage();
  const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  await p.route('**/*', (r) => local(r.request().url()) ? r.continue() : r.abort());
  await p.goto(PAGE); await require('./helpers').ready(p);
  // make every meta write fail like a full storage
  await p.evaluate(() => { const set = Storage.prototype.setItem; Storage.prototype.setItem = function (k, v) { if (k.startsWith('dailyRecord._')) throw new Error('QuotaExceededError'); return set.call(this, k, v); }; });
  await p.locator('#sex-ask [data-sex="f"]').click(); await p.waitForTimeout(300);
  check(await p.isVisible('#toast') && (await p.textContent('#toast')).includes('沒存起來'), 'toast tells the user');
  await p.click('#menubtn'); await menuGo(p, 'set');
  await require('./helpers').openData(p); await p.click('#errlog summary'); await p.waitForTimeout(100);
  const log = await p.inputValue('#errlog-out');
  check(log.includes('setSex：QuotaExceededError'), 'error is in the log');
  await p.click('#errlog-clear');
  check((await p.inputValue('#errlog-out')) === '目前沒有錯誤', 'log cleared');
  console.log('errs', errs); check(!errs.length, 'no page errors'); await b.close();
})();
