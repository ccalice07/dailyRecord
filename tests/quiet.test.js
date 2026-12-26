// The header status and the bottom save bar stay out of sight unless something needs attention.
const { chromium } = require('playwright');
const { page, check, menuGo, local } = require('./helpers');
(async () => {
  const PAGE = page();
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
  await ctx.addInitScript(() => { if (!sessionStorage.getItem('s')) { sessionStorage.setItem('s', '1'); localStorage.setItem('dailyRecord._profile', JSON.stringify({ sex: 'f', introDone: true })); } });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  await p.route('**/*', (r) => local(r.request().url()) ? r.continue() : r.abort());
  await p.goto(PAGE); await require('./helpers').ready(p);
  check(await p.isHidden('#status') && (await p.textContent('#status')).includes('本機'), 'local mode: status text kept but hidden');
  check(await p.isHidden('#savebar'), 'nothing to say: no save bar');

  await p.click('#menubtn'); await menuGo(p, 'food');
  await p.fill('#m-food', '牛肉麵'); await p.click('#m-add'); await p.waitForTimeout(1500); // autosave runs after a short pause
  check((await p.textContent('#savemsg')) === '已自動儲存 ✓' && await p.isHidden('#savebar'), 'saved: text is there, bar hidden');

  await p.click('[aria-label="刪除這一餐"]'); await p.waitForTimeout(200);
  check(await p.isVisible('#savebar') && await p.isVisible('#undo-btn'), 'delete: bar shows 復原');
  await p.click('#undo-btn'); await p.waitForTimeout(300);
  check((await p.innerText('#meals')).includes('牛肉麵'), 'undo restores the meal');
  await p.waitForTimeout(4500);
  check(await p.isHidden('#savebar'), 'after undo and save: bar hides again');

  await p.click('[aria-label="刪除這一餐"]'); await p.waitForTimeout(6800);
  check(await p.isHidden('#savebar'), 'undo window over: bar hides');

  // a save that fails: the bar stays with the message and 重試
  await p.evaluate(() => { const orig = Storage.prototype.setItem; window.__restore = () => { Storage.prototype.setItem = orig; };
    Storage.prototype.setItem = function (k, v) { if (String(k).startsWith('dailyRecord.day.')) throw new DOMException('full', 'QuotaExceededError'); return orig.call(this, k, v); }; });
  await p.fill('#m-food', '水餃'); await p.click('#m-add'); await p.waitForTimeout(1500);
  check(await p.isVisible('#savebar') && (await p.textContent('#savemsg')).includes('失敗'), 'save failed: bar visible: ' + await p.textContent('#savemsg'));
  await p.waitForTimeout(4500);
  check(await p.isVisible('#savebar'), 'failure stays visible');
  await p.evaluate(() => window.__restore()); await p.fill('#m-food', '湯'); await p.click('#m-add'); await p.waitForTimeout(6000);
  check(await p.isHidden('#savebar'), 'saved again: bar hides: ' + await p.textContent('#savemsg'));

  // connection problems do show in the header
  await p.evaluate(() => { document.getElementById('status').textContent = '同步中斷，請重新開啟頁面'; }); await p.waitForTimeout(50);
  check(await p.isVisible('#status'), 'sync problem: status shown');
  await p.evaluate(() => { document.getElementById('status').textContent = '已同步到你的帳號'; }); await p.waitForTimeout(50);
  check(await p.isHidden('#status'), 'synced: status hidden');

  // English interface: translated quiet texts stay hidden too
  await p.click('#menubtn'); await p.click('[data-lang-set="en"]'); await p.waitForTimeout(900);
  check(await p.isHidden('#savebar') && await p.isHidden('#status'), 'English: still quiet: ' + await p.textContent('#savemsg'));
  check(!errs.length, 'no page errors: ' + errs.join(' | '));
  await b.close();
})();
