// Empty days stay quiet: no save note, no empty meal list text, and an old failed 我起床了 tap is not kept on the page.
const { chromium } = require('playwright');
const { page, check, local, ready, menuGo } = require('./helpers');
(async () => {
  const PAGE = page(); const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
  await ctx.addInitScript(() => localStorage.setItem('dailyRecord.lastStamp', JSON.stringify({ kind: 'wake', at: new Date(Date.now() - 86400000).toISOString(), ok: false, msg: '找不到入睡時間，請先按「我要睡了」，或直接手動填寫' })));
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  await p.route('**/*', (r) => local(r.request().url()) ? r.continue() : r.abort());
  await p.goto(PAGE); await ready(p);
  for (const go of ['sleep', 'food', 'body']) {
    await menuGo(p, go); await p.waitForTimeout(200);
    check(await p.isHidden('#savebar'), go + ': no save bar on an empty day: ' + await p.textContent('#savemsg'));
  }
  await menuGo(p, 'food'); check(await p.isHidden('#meals'), 'no empty meal list text');
  await menuGo(p, 'sleep'); check(await p.isHidden('#stamplast'), 'an old failed tap is not shown');
  await p.click('#stamp-wake'); await p.waitForTimeout(300);
  check(await p.isVisible('#savebar') && (await p.textContent('#savemsg')).includes('找不到入睡時間'), 'a failed tap is told in the bar once');
  check(await p.isHidden('#stamplast'), 'and not kept on the page');
  check(!errs.length, 'no page errors: ' + errs);
  await b.close();
})().catch((e) => { console.error(e); process.exit(1); });
