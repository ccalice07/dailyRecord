// ☰ menu: 回顧與建議 group holds AI 建議, 過往記錄 and 週報.
const { chromium } = require('playwright');
(async () => {
  const PAGE = require('./helpers').page();
  const b = await chromium.launch();
  for (const scheme of ['light', 'dark']) {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, colorScheme: scheme });
    const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
    await p.route('**/*', (r) => require('./helpers').local(r.request().url()) ? r.continue() : r.abort());
    const check = (ok, what) => { if (!ok) { console.log('FAIL ' + what); process.exitCode = 1; } else console.log('ok ' + what); };
    await p.goto(PAGE); await p.waitForTimeout(600);
    await p.click('#menubtn');
    check(await p.isHidden('#mg-items') && await p.getAttribute('#mg-toggle', 'aria-expanded') === 'false', 'group starts collapsed');
    check(await p.isHidden('#menu [data-go="hist"]'), 'sub items hidden');
    await p.click('#mg-toggle');
    check(await p.isVisible('#menu [data-go="ai"]') && await p.isVisible('#menu [data-go="past"]') && await p.isVisible('#menu [data-go="hist"]'), 'expands to 3 items');
    check(await p.getAttribute('#mg-toggle', 'aria-expanded') === 'true' && await p.isVisible('#menu'), 'aria-expanded and menu stays open');
    if (scheme === 'light') await p.locator('#menu').screenshot({ path: 'menu-light.png' });
    else await p.locator('#menu').screenshot({ path: 'menu-dark.png' });
    await p.click('#menu [data-go="hist"]');
    check(await p.isHidden('#menu') && await p.isVisible('#view-hist'), '週報 opens and menu closes');
    await p.click('#menubtn');
    check(await p.isVisible('#menu [data-go="hist"]') && await p.getAttribute('#menu [data-go="hist"]', 'aria-current') === 'page', 'group open on 週報 with current item');
    await p.click('#mg-toggle'); check(await p.isHidden('#mg-items'), 'collapses again');
    await p.click('#menu [data-go="home"]'); await p.click('#menubtn');
    check(await p.isHidden('#mg-items'), 'collapsed when on home');
    await p.keyboard.press('Escape'); check(await p.isHidden('#menu'), 'Escape closes menu');
    // 計畫與設定 group
    check(await p.isHidden('#mg-plan-items'), '計畫與設定 starts collapsed');
    await p.click('#menubtn'); await p.click('#mg-plan-toggle');
    check(await p.isVisible('#menu [data-go="plan"]') && await p.isVisible('#menu [data-go="set"]'), '計畫與設定 expands to 2 items');
    check(await p.isHidden('#mg-items'), 'other group stays collapsed');
    await p.waitForTimeout(250); await p.locator('#menu').screenshot({ path: 'menu2-' + scheme + '.png' });
    await p.click('#menu [data-go="set"]');
    check(await p.isVisible('#view-set') && await p.isHidden('#menu'), '目標與設定 opens');
    await p.click('#menubtn');
    check(await p.isVisible('#menu [data-go="set"]') && await p.isHidden('#mg-items') && await p.getAttribute('#menu [data-go="set"]', 'aria-current') === 'page', 'group open on 目標與設定');
    await require('./helpers').menuGo(p, 'plan'); check(await p.isVisible('#view-plan'), '運動計畫 opens');
    await p.goto(PAGE + '#report'); await p.reload(); await p.waitForTimeout(600);
    check(await p.isVisible('#view-hist'), '#report link still opens 週報');
    console.log(scheme, 'errs', errs); await ctx.close();
  }
  await b.close();
})();
