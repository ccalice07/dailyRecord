// New features: a plugged-in backend (window.healthJournalBackend), 補記昨天, CSV export, 自訂每週課表.
const { chromium } = require('playwright');
const fs = require('fs');
const { page, check, local, ready, waitSaved, menuGo } = require('./helpers');
(async () => {
  const PAGE = page(); const b = await chromium.launch();
  const open = async (opts = {}, init) => {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, acceptDownloads: true });
    if (opts.clock) await ctx.clock.install({ time: opts.clock });
    if (init) await ctx.addInitScript(init);
    const p = await ctx.newPage(); p.errs = []; p.on('pageerror', (e) => p.errs.push(e.message));
    await p.route('**/*', (r) => local(r.request().url()) ? r.continue() : r.abort());
    await p.goto(PAGE); await ready(p); return p;
  };

  // 1) another backend: the app runs on a Collection over sessionStorage, nothing in localStorage
  {
    const p = await open({}, () => {
      const kv = { get: (k) => sessionStorage.getItem(k), set: (k, v) => sessionStorage.setItem(k, v), remove: (k) => sessionStorage.removeItem(k), keys: () => Object.keys(sessionStorage) };
      let c = null; // created on first read, after js/lib/index.js has put keyValueCollection on the page
      Object.defineProperty(window, 'healthJournalBackend', { get: () => ({ name: '測試後端', collection: c || (c = keyValueCollection(kv, 'test.')) }) });
    });
    check(await p.evaluate(() => mode) === 'db' && (await p.textContent('#status')) === '已同步到測試後端', 'backend: synced mode on the plugged-in collection');
    await menuGo(p, 'body'); await p.fill('#weight', '51.5'); await waitSaved(p);
    const ss = await p.evaluate(() => ({ s: Object.keys(sessionStorage).filter((k) => k.startsWith('test.2')), l: Object.keys(localStorage).filter((k) => k.startsWith('dailyRecord.day.')) }));
    check(ss.s.length === 1 && !ss.l.length, 'backend: day written to the backend, not localStorage');
    await p.reload(); await ready(p); await menuGo(p, 'body');
    check(await p.inputValue('#weight') === '51.5', 'backend: survives reload');
    await menuGo(p, 'set'); check(await p.isHidden('#lockset'), 'backend: no PIN lock (not on-device)');
    check(!p.errs.length, 'backend: no page errors ' + p.errs.join(' | '));
    await p.context().close();
  }

  // 2) 補記昨天 at 08:00, with a record 2 days ago and nothing yesterday
  {
    const at8 = new Date(); at8.setHours(8, 0, 0, 0);
    const p = await open({ clock: at8 }, () => {
      if (sessionStorage.getItem('seeded')) return; sessionStorage.setItem('seeded', '1');
      const d = new Date(); d.setDate(d.getDate() - 2); const k = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
      localStorage.setItem('dailyRecord.day.' + k, JSON.stringify({ date: k, water: 4, updatedAt: d.toISOString() }));
    });
    check(await p.isVisible('#yday') && (await p.textContent('#yday-t')).includes('睡眠和飲食'), '補記昨天 shown before 11:00');
    await p.click('#yday-go');
    const y = await p.evaluate(() => shift(ymd(new Date()), -1));
    check(await p.inputValue('#date') === y && await p.evaluate(() => document.body.dataset.page) === 'sleep' && await p.isVisible('#datebar'), 'opens yesterday on 睡眠');
    await p.fill('#bed', '23:30'); await p.fill('#wake', '07:00'); await waitSaved(p);
    await p.click('#tabbar [data-go="home"]'); await p.waitForTimeout(200);
    check(await p.inputValue('#date') === await p.evaluate(() => ymd(new Date())), '首頁 back on today');
    check(await p.isVisible('#yday') && (await p.textContent('#yday-t')) === '昨天的飲食還沒記，要補一下嗎？', 'only 飲食 left');
    await p.click('#yday-x'); await p.reload(); await ready(p);
    check(await p.isHidden('#yday'), '✕ hides it for today');
    await p.context().close();
    const p2 = await open({ clock: new Date(at8.getTime() + 4 * 3600e3) }, () => {
      const d = new Date(); d.setDate(d.getDate() - 2); const k = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
      localStorage.setItem('dailyRecord.day.' + k, JSON.stringify({ date: k, water: 4 }));
    });
    check(await p2.isHidden('#yday'), 'not shown after 11:00');
    await p2.context().close();
  }

  // 3) CSV download and 4) 自訂每週課表
  {
    const p = await open();
    await menuGo(p, 'body'); await p.fill('#weight', '50.2'); await require('./helpers').openBody(p); await p.fill('#exercise', '30'); await waitSaved(p);
    await menuGo(p, 'set');
    const [dl] = await Promise.all([p.waitForEvent('download'), p.click('#bk-csv')]);
    const csv = fs.readFileSync(await dl.path(), 'utf8');
    const today = await p.evaluate(() => ymd(new Date()));
    check(dl.suggestedFilename() === 'health-journal-' + today + '.csv' && csv.startsWith('\uFEFF日期,') && csv.includes(today + ',,,,,,50.2,30,'), 'CSV downloaded with today\'s row');

    await menuGo(p, 'plan'); await p.click('#wk-plan-edit summary');
    await p.waitForFunction(() => document.querySelectorAll('#wk-plan-days select').length === 7);
    check(await p.locator('#wk-plan-days select').count() === 7 && await p.inputValue('#wk-plan-1') === 'A', 'editor: 7 days, default Monday = 肌力 A');
    await p.selectOption('#wk-plan-1', 'cardio'); await p.selectOption('#wk-plan-3', 'A'); await p.click('#wk-plan-save');
    await p.waitForFunction(() => document.getElementById('wk-plan-msg').textContent.startsWith('已儲存課表'));
    const mon = await p.$eval('#wk-week .wk-day:first-child .p', (x) => x.textContent);
    const prof = await p.evaluate(() => JSON.parse(localStorage.getItem('dailyRecord._profile')));
    check(mon === '輕鬆有氧' && prof.weekPlan[1] === 'cardio' && prof.weekPlan[3] === 'A', 'saved: Monday is now 輕鬆有氧');
    await p.reload(); await ready(p);
    check(await p.$eval('#wk-week .wk-day:first-child .p', (x) => x.textContent) === '輕鬆有氧', 'custom plan survives reload');
    await p.click('#wk-plan-edit summary'); await p.click('#wk-plan-reset');
    await p.waitForFunction(() => document.getElementById('wk-plan-msg').textContent === '已恢復預設課表');
    check(await p.$eval('#wk-week .wk-day:first-child .p', (x) => x.textContent) === 'A' && !(await p.evaluate(() => 'weekPlan' in profile)), 'reset to default');
    check(!p.errs.length, 'no page errors ' + p.errs.join(' | '));
    await p.context().close();
  }
  await b.close();
})();
