// 生理性別: cycle tracking only for 女性; first-open question on home; older journals with period days count as 女性.
const { chromium } = require('playwright');
const { page, menuGo } = require('./helpers');
(async () => {
  const PAGE = page();
  const b = await chromium.launch();
  const check = (ok, what) => { console.log((ok ? 'ok ' : 'FAIL ') + what); if (!ok) process.exitCode = 1; };
  const open = async (scheme, seed) => {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, colorScheme: scheme });
    await ctx.addInitScript((seed) => {
      window.__prompts = [];
      const smp = { json: async (p) => { window.__prompts.push(p); return { sleep: 'a', food: 'b', body: 'c', today: ['x', 'y', 'z'] }; } };
      window.claude = { use: async (n) => n === 'sample' ? smp : null };
      if (seed && !localStorage.getItem('seeded')) { localStorage.setItem('seeded', '1'); localStorage.setItem('dailyRecord.days', JSON.stringify(seed)); }
    }, seed);
    const p = await ctx.newPage(); p.errs = []; p.on('pageerror', (e) => p.errs.push(e.message));
    await p.route('**/*', (r) => require('./helpers').local(r.request().url()) ? r.continue() : r.abort());
    await p.goto(PAGE); await require('./helpers').ready(p);
    return { ctx, p };
  };
  const go = async (p, pg) => { await p.click('#menubtn'); await menuGo(p, pg); await p.waitForTimeout(200); };
  const d = new Date(); const k = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  for (const scheme of ['light', 'dark']) {
    // new user: one day with sleep only, no period days
    const { ctx, p } = await open(scheme, { [k]: { date: k, sleep: { bed: '00:30', wake: '07:30' }, health: { symptoms: [] } } });
    check(await p.isVisible('#sex-ask'), scheme + ': new user sees the question');
    await p.locator('#sex-ask').screenshot({ path: 'sex-ask-' + scheme + '.png' });
    if (scheme === 'light') {
      await go(p, 'body'); check(await p.isHidden('#period-card') && await p.isHidden('#cycle-card'), 'no cycle cards before choosing');
      await go(p, 'home'); await p.click('#sex-ask [data-sex="m"]'); await p.waitForTimeout(200);
      check(await p.isHidden('#sex-ask'), 'question gone after 男性');
      await p.reload(); await require('./helpers').ready(p);
      check(await p.isHidden('#sex-ask'), 'still gone after reload');
      check(await p.isHidden('#h-cycle'), 'no cycle line on home');
      await go(p, 'body'); check(await p.isHidden('#period-card') && await p.isHidden('#cycle-card'), 'no cycle cards for 男性');
      await p.click('#menubtn'); check(!(await p.textContent('#m-body')).includes('經期'), 'menu hint without 經期'); await p.keyboard.press('Escape');
      await go(p, 'set');
      check(await p.isHidden('#pf-cycle-wrap'), 'no cycle switch in settings');
      check(await p.getAttribute('.sexrow [data-sex="m"]', 'aria-pressed') === 'true', 'settings shows 男性');
      check(await p.isHidden('#view-set .cy-only >> nth=0'), 'doctor text hides 經期');
      await p.click('#dr-copy'); check(!(await p.inputValue('#dr-out')).includes('■ 月經'), 'doctor summary without 月經');
      await go(p, 'hist'); check(!(await p.innerText('#rp-table')).includes('經期天數'), 'weekly report without 經期天數');
      await go(p, 'ai'); await p.waitForTimeout(400);
      const pr = await p.evaluate(() => window.__prompts.join('\n'));
      check(pr.includes('"sex":"male"') && !pr.includes('"cycle":{'), 'AI prompt has sex male and no cycle');
      await go(p, 'set'); await p.click('.sexrow [data-sex="f"]'); await p.waitForTimeout(200);
      check(await p.isVisible('#pf-cycle-wrap'), 'cycle switch back for 女性');
      await go(p, 'body'); check(await p.isVisible('#period-card') && await p.isVisible('#cycle-card'), 'cycle cards for 女性');
    }
    console.log(scheme, 'errs', p.errs); await ctx.close();
  }
  // older journal: period days, no sex set
  const { ctx, p } = await open('light', { [k]: { date: k, period: { flow: 3 }, health: { symptoms: [] } } });
  check(await p.isHidden('#sex-ask'), 'older journal: no question');
  check(await p.isVisible('#h-cycle'), 'older journal: cycle line on home');
  console.log('old errs', p.errs); await ctx.close();
  await b.close();
})();
