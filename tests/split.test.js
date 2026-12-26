const { chromium } = require('playwright');
(async () => {
  const PAGE = require('./helpers').page();
  const b = await chromium.launch();
  for (const scheme of ['light', 'dark']) {
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, colorScheme: scheme });
  await ctx.addInitScript(() => {
    if (localStorage.getItem('seeded')) return; localStorage.setItem('seeded', '1');
    const t = new Date(), k = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
    const o = {}; for (let i = 0; i < 40; i++) { const d = new Date(t); d.setDate(d.getDate() - i); o[k(d)] = { date: k(d), sleep: { bed: '01:00', wake: '08:30', quality: 3 }, meals: [], water: 3, health: { mood: 3, weight: 43 - i * 0.05, symptoms: i === 1 ? ['頭痛'] : [] }, period: i >= 30 && i < 35 ? { flow: 3 } : {} }; }
    localStorage.setItem('dailyRecord.days', JSON.stringify(o));
  });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.route('**/*', r => require('./helpers').local(r.request().url()) ? r.continue() : r.abort());
  await p.goto(PAGE); await require('./helpers').ready(p);
  const visCards = () => p.evaluate(() => [...document.querySelectorAll('section.card')].filter(e => e.offsetParent !== null).map(e => e.querySelector('h2')?.textContent.trim()));
  const go = async (pg) => { await p.click('#menubtn'); await require('./helpers').menuGo(p, pg); await p.waitForTimeout(300); };
  if (scheme === 'light') {
    console.log('menu:', (await p.$$eval('#menu b', a => a.map(x => x.textContent))).join(' / '));
    for (const pg of ['hist', 'plan', 'body', 'sleep']) { await go(pg); console.log(pg, '→', (await visCards()).join(' | '), '| del visible:', await p.isVisible('#del')); }
    await go('home'); console.log('home del visible:', await p.isVisible('#del'));
    await go('body'); console.log('more open today:', await p.evaluate(() => document.getElementById('h-more').open), '| sum:', await p.textContent('#h-more-sum'), '| cycle:', await p.textContent('#cycle-line'));
    await p.click('#prev'); await p.waitForTimeout(300); console.log('yesterday more open:', await p.evaluate(() => document.getElementById('h-more').open), '| sum:', await p.textContent('#h-more-sum'));
    await p.click('#next'); await p.waitForTimeout(300);
    await p.click('#h-more summary'); await p.click('#symptoms button >> nth=3'); await p.fill('#healthnote', '測試'); console.log('sum after edit:', await p.textContent('#h-more-sum'));
    await p.click('#del'); await p.click('#del-no');
    await go('past'); for (const c of ['sleep', 'food', 'body']) { await p.click(`[data-past="${c}"]`); console.log('past', c, '→', (await visCards()).join(' | '), '| items', await p.locator('#pastlist .day').count()); }
    console.log('sleep chart drawn:', await p.evaluate(() => !!document.querySelector('#chart svg rect')), '| weight chart:', await p.evaluate(() => !!document.querySelector('.weight-card svg')));
    await p.evaluate(() => { location.hash = '#report'; }); await p.waitForTimeout(300); console.log('#report →', (await visCards()).join(' | '), '| title:', await p.textContent('#pagename'));
    await go('plan'); await p.reload(); await require('./helpers').ready(p); console.log('reload plan →', (await visCards()).join(' | '));
    await go('body'); await p.screenshot({ path: 'split-body.png', fullPage: true });
  } else { await go('past'); await p.click('[data-past="body"]'); await p.screenshot({ path: 'split-past-dark.png', fullPage: true }); }
  console.log(scheme, 'errs', errs);
  await ctx.close();
  }
  await b.close();
})();
