const { chromium } = require('playwright');
(async () => {
  const PAGE = require('./helpers').page();
  const b = await chromium.launch();
  const mk = async () => {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
    await ctx.addInitScript(() => {
      const RD = Date; window.__now = new RD(2026, 11, 4, 23, 0).getTime();
      class FD extends RD { constructor(...a) { super(...(a.length ? a : [window.__now])); } static now() { return window.__now; } }
      window.Date = FD;
    });
    const p = await ctx.newPage(); p.errs = []; p.on('pageerror', e => p.errs.push(e.message));
    await p.route('**/*', r => require('./helpers').local(r.request().url()) ? r.continue() : r.abort());
    await p.goto(PAGE); await require('./helpers').ready(p); await p.evaluate(() => localStorage.setItem('dailyRecord.page','sleep')); await p.reload(); await require('./helpers').ready(p);
    return p;
  };
  const at = (p, h, m, d = 5) => p.evaluate(([d, h, m]) => { window.__now = new Date(2026, 11, d, h, m).getTime(); }, [d, h, m]);
  const hash = async (p, h) => { await p.evaluate((h) => { location.hash = h; }, h); await p.waitForTimeout(400); };
  const st = (p) => p.evaluate(() => ({ days: JSON.parse(JSON.stringify(Object.fromEntries(Object.keys(localStorage).filter((k) => k.startsWith('dailyRecord.day.')).map((k) => [k.slice(16), JSON.parse(localStorage.getItem(k))]))) || '{}'), open: localStorage.getItem('dailyRecord.sleepStart'), last: JSON.parse(localStorage.getItem('dailyRecord.lastStamp') || 'null') }));

  // 1: page left open on 12-04 with unsaved change, sleep then wake next morning via hashchange
  let p = await mk();
  await p.fill('#sleepnote', '有點累'); 
  await at(p, 1, 20); await hash(p, '#sleep');
  await at(p, 8, 0); await hash(p, '#wake');
  let s = await st(p);
  console.log('1) 12-04 note:', s.days['2026-12-04'] && s.days['2026-12-04'].sleep.note, '| 12-05 sleep:', JSON.stringify(s.days['2026-12-05'] && s.days['2026-12-05'].sleep), '| open:', s.open, '| last:', JSON.stringify(s.last));
  console.log('   card:', await p.textContent('#stamplast'), '| date shown:', await p.inputValue('#date'), '| errs', p.errs);
  await p.locator('section.sleep').screenshot({ path: 'wake-ok.png' });
  await p.context().close();

  // 2: save fails -> start kept, red message, retry works without duplicates
  p = await mk();
  await at(p, 1, 0); await hash(p, '#sleep');
  await p.evaluate(() => { const o = Storage.prototype.setItem; window.__fail = true; Storage.prototype.setItem = function (k, v) { if (window.__fail && k === 'dailyRecord.days') throw new Error('x'); return o.call(this, k, v); }; });
  await at(p, 7, 30); await hash(p, '#wake');
  s = await st(p);
  console.log('2) fail: open kept:', !!s.open, '| last:', JSON.stringify(s.last), '| bad class:', await p.evaluate(() => document.getElementById('stamplast').className), '| bed field:', await p.inputValue('#bed'));
  await p.evaluate(() => { window.__fail = false; });
  await at(p, 7, 35); await hash(p, '#wake');
  s = await st(p);
  console.log('   retry: 12-05 sleep:', JSON.stringify(s.days['2026-12-05'] && s.days['2026-12-05'].sleep), '| open:', s.open, '| errs', p.errs);
  await p.context().close();

  // 3: short (<15 min)
  p = await mk();
  await at(p, 23, 10, 4); await hash(p, '#sleep'); await at(p, 23, 20, 4); await hash(p, '#wake');
  s = await st(p); console.log('3) short: open:', s.open, '| last:', s.last.msg, '| errs', p.errs);
  // 4: normal same day nap via buttons
  await at(p, 23, 30, 4); await p.click('#stamp-bed'); await p.waitForTimeout(200); await at(p, 23, 59, 4); await p.click('#stamp-wake'); await p.waitForTimeout(300);
  s = await st(p); console.log('4) nap:', JSON.stringify(s.days['2026-12-04'].sleep.naps), '| msg:', await p.textContent('#savemsg'));
  await p.context().close(); await b.close();
})();
