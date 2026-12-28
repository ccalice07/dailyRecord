// 刪除全部資料: needs the typed word, then removes every day and meta doc.
const { chromium } = require('playwright');
const { page, check, menuGo, local } = require('./helpers');
(async () => {
  const PAGE = page();
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
  await ctx.addInitScript(() => {
    if (sessionStorage.getItem('seeded')) return; sessionStorage.setItem('seeded', '1');
    localStorage.setItem('dailyRecord.days', JSON.stringify({ '2026-01-01': { date: '2026-01-01', water: 3 }, '2026-01-02': { date: '2026-01-02', water: 5 } }));
    localStorage.setItem('dailyRecord._profile', JSON.stringify({ sex: 'f', sleepGoal: 8 }));
    localStorage.setItem('dailyRecord._inbody', JSON.stringify({ entries: [{ date: '2026-01-01', weight: 50 }] }));
  });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  await p.route('**/*', (r) => local(r.request().url()) ? r.continue() : r.abort());
  await p.goto(PAGE); await require('./helpers').ready(p);
  await p.click('#menubtn'); await menuGo(p, 'set');
  check(await p.isHidden('#wipe') && await p.isHidden('#bk-restore') && await p.isHidden('#errlog'), 'settings: delete, restore and error log folded away');
  await require('./helpers').openData(p); await p.click('#terms-view');
  check(await p.isVisible('#terms') && (await p.innerText('#terms')).includes('送給 AI 的內容') && (await p.textContent('#terms-ok')) === '關閉', 'privacy policy readable from 隱私與資料管理');
  await p.click('#terms-ok'); check(await p.isHidden('#terms'), '關閉 closes it');
  await p.click('#wipe');
  check(await p.isDisabled('#wipe-go'), 'delete disabled before typing');
  await p.fill('#wipe-word', '刪');
  check(await p.isDisabled('#wipe-go'), 'wrong word keeps it disabled');
  await p.fill('#wipe-word', '刪除'); await p.click('#wipe-go'); await p.waitForTimeout(300);
  const left = await p.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith('dailyRecord.')));
  check(left.length === 0, 'local data removed (left: ' + left.join(',') + ')');
  check((await p.textContent('#wipe-msg')).includes('已刪除'), 'confirmation shown');
  await p.reload(); await require('./helpers').ready(p);
  check(await p.evaluate(() => days.size) === 0, 'nothing comes back after reload');
  console.log('errs', errs); check(!errs.length, 'no page errors'); await b.close();
})();
