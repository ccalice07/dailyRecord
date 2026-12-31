const { chromium } = require('playwright');
const { check } = require('./helpers');
(async () => {
  const PAGE = require('./helpers').page();
  const b = await chromium.launch();
  for (const scheme of ['light', 'dark']) {
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, colorScheme: scheme });
  await ctx.addInitScript(() => {
    if (localStorage.getItem('seeded')) return; localStorage.setItem('seeded', '1');
    const t = new Date(), k = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
    const o = {};
    for (let i = 0; i < 90; i++) { const d = new Date(t); d.setDate(d.getDate() - i); const good = i % 2 === 0;
      const r = { date: k(d), sleep: { bed: '01:00', wake: good ? '09:00' : '06:30' }, meals: [], water: good ? 8 : 3, health: { mood: good ? 4 : 2, energy: good ? 4 : 2, symptoms: [] } };
      // cycles every 28 days starting 10 days ago: period days 0-4
      const cd = ((10 - i) % 28 + 28) % 28; if (cd < 5) { r.period = { flow: 3 }; r.health.symptoms = ['疲倦', '腹痛']; } if (cd >= 20) r.health.symptoms = ['腹脹'];
      if (i % 3 === 0) { r.health.workout = 'A'; r.health.sets = { '伏地挺身': (8 + Math.floor((90 - i) / 15)) + '下', '啞鈴划船': (2 + (90 - i) / 30).toFixed(1) + 'kg×12' }; r.health.extra = [{ name: '深蹲', detail: '3x' + (10 + Math.floor((90 - i) / 30)) }]; }
      o[k(d)] = r; }
    localStorage.setItem('dailyRecord.days', JSON.stringify(o));
  });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.route('**/*', r => require('./helpers').local(r.request().url()) ? r.continue() : r.abort());
  await p.goto(PAGE); await require('./helpers').ready(p);
  const go = async (pg) => { await p.click('#menubtn'); await require('./helpers').menuGo(p, pg); await p.waitForTimeout(250); };
  if (scheme === 'light') {
    console.log('home debt:', await p.textContent('#h-sleep-debt'), '| hidden', await p.isHidden('#h-sleep-debt'));
    check(await p.isVisible('#h-sleep-debt'), 'sleep debt line shown');
    await go('past'); await p.click('[data-past="sleep"]'); console.log('past sleep notes:', (await p.$$eval('#past-stats .past-note', a => a.map(x => x.textContent))).join(' || '));
    await p.click('[data-past="body"]'); console.log('mood links:', (await p.$$eval('#past-stats .past-note', a => a.map(x => x.textContent))).join(' || '));
    check((await p.innerText('#past-stats')).includes('睡滿 7 小時的日子心情平均 4.0'), 'mood vs sleep comparison');
    await go('plan'); console.log('progress:', (await p.$$eval('.prog-row', a => a.map(x => x.innerText.replace(/\n/g, ' ')))).join(' || '));
    check((await p.locator('.prog-row').count()) === 3 && (await p.innerText('#prog')).includes('+1.1 kg'), 'three exercise curves with kg gain');
    await go('body'); await require('./helpers').openBody(p); console.log('pattern:', (await p.innerText('#cy-pattern')).replace(/\n/g, ' | '));
    check((await p.innerText('#cy-pattern')).includes('月經期') && (await p.innerText('#cy-pattern')).includes('疲倦'), 'cycle phase pattern');
  }
  await go('plan'); await p.screenshot({ path: `prog-${scheme}.png`, fullPage: true });
  await go('body'); await require('./helpers').openBody(p); await p.locator('#cy-pattern').screenshot({ path: `pattern-${scheme}.png` });
  console.log(scheme, 'errs', errs); await ctx.close();
  }
  await b.close();
})();
