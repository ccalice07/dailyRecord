// 經期週期: the four-phase bar (dates, 今天, preview another phase, 回到今天) and today's reminders from today's record.
const { chromium } = require('playwright');
const H = require('./helpers');
const { check, ready } = H;
const day = (k, rec) => localStorage.setItem('dailyRecord.day.' + k, JSON.stringify({ date: k, updatedAt: k + 'T12:00:00Z', ...rec }));
(async () => {
  const b = await chromium.launch();
  const open = async (scheme, extra) => {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, colorScheme: scheme });
    await ctx.clock.install({ time: new Date('2026-12-30T17:00:00') });
    await ctx.addInitScript(({ day: src, extra }) => {
      if (sessionStorage.getItem('seeded')) return; sessionStorage.setItem('seeded', '1');
      const day = eval(src);
      localStorage.setItem('dailyRecord._profile', JSON.stringify({ sex: 'f', waterGoal: 8 }));
      // periods start 11/1, 11/29, 12/27 (28-day cycles, 5 days each) → 12/30 is day 4 of the period … unless extra moves it
      for (const s of extra.starts) for (let i = 0; i < 5; i++) { const d = new Date(s + 'T12:00:00'); d.setDate(d.getDate() + i); const k = d.toISOString().slice(0, 10); day(k, { period: { flow: i ? 2 : 3 } }); }
      if (extra.today) day('2026-12-30', extra.today);
    }, { day: day.toString(), extra });
    const p = await ctx.newPage(); p.errs = []; p.on('pageerror', (e) => p.errs.push(e.message));
    await p.route('**/*', (r) => H.local(r.request().url()) ? r.continue() : r.abort());
    await p.goto(H.page()); await ready(p); await p.evaluate(() => show('body')); await require('./helpers').openBody(p); await p.waitForTimeout(150);
    return { ctx, p };
  };

  // today in the luteal phase (cycles start 10/13, 11/10, 12/8 → 12/30 is day 23 of 28), with a record that triggers reminders
  {
    const { ctx, p } = await open('light', { starts: ['2026-10-13', '2026-11-10', '2026-12-08'],
      today: { sleep: { bed: '01:30', wake: '06:30' }, water: 2, health: { symptoms: ['頭痛'], mood: 2 } } });
    const segs = await p.$$eval('#cy-phases .cy-seg', (s) => s.map((x) => [x.dataset.phase, x.querySelector('small').textContent, x.classList.contains('now'), x.getAttribute('aria-pressed')]));
    check(JSON.stringify(segs) === JSON.stringify([['月經期', '12/8–12/12', false, 'false'], ['濾泡期', '12/13–12/19', false, 'false'], ['排卵期', '12/20–12/22', false, 'false'], ['黃體期', '12/23–1/4', true, 'true']]), 'four phases with dates, today in 黃體期: ' + JSON.stringify(segs));
    const mine = await p.innerText('#cy-today');
    check(mine.includes('今天的提醒') && mine.includes('昨晚睡 5 小時') && mine.includes('心情比較低落'), 'today\'s reminders with reasons: ' + mine.replace(/\n/g, ' | '));
    check((await p.$$('#cy-today .tip')).length === 3, 'at most three reminders');
    check((await p.innerText('#cy-body')).includes('黃體期：黃體素上升'), 'general 黃體期 tips still shown');
    check(!(await p.innerText('#cy-phases')).includes('null'), 'no stray text in the bar');
    await p.evaluate(() => { const c = document.getElementById('cycle-card'); window.scrollTo(0, c.getBoundingClientRect().top + scrollY - 140); });
    await p.waitForTimeout(100); await p.screenshot({ path: 'cycle-phases-light.png' });
    // preview another phase
    await p.click('#cy-phases [data-phase="濾泡期"]');
    const pv = await p.innerText('#cy-body');
    check(pv.includes('濾泡期（12/13–12/19）') && pv.includes('雌激素逐漸上升') && await p.isHidden('#cy-today') && await p.isVisible('#cy-back'), 'preview: 濾泡期 tips, no personal reminders, 回到今天');
    check(await p.getAttribute('#cy-phases [data-phase="濾泡期"]', 'aria-pressed') === 'true' && await p.getAttribute('#cy-phases [data-phase="黃體期"]', 'aria-pressed') === 'false', 'aria-pressed follows the preview');
    await p.click('#cy-back');
    check(await p.isVisible('#cy-today') && await p.evaluate(() => document.activeElement.dataset.phase) === '黃體期', '回到今天: back, focus on today\'s phase');
    await p.click('#cy-phases [data-phase="排卵期"]'); await p.click('#cy-phases [data-phase="黃體期"]');
    check(await p.isVisible('#cy-today'), 'tapping today\'s phase also returns');
    // the reminders follow today's record
    await p.click('#p-pain button >> nth=0').catch(() => {});
    await p.evaluate(() => { draft.water = 6; draft.health.mood = 4; draft.health.symptoms = []; draft.sleep = { bed: '23:00', wake: '07:00' }; markDirty(); });
    await H.waitSaved(p); await p.waitForTimeout(200);
    check(await p.isHidden('#cy-today') || !(await p.$('#cy-today')), 'after saving, reminders refresh on their own: nothing to remind, no block');
    check(!p.errs.length, 'no page errors ' + p.errs.join(' | '));
    await ctx.close();
  }
  // late: 12/30 is past the predicted day
  {
    const { ctx, p } = await open('dark', { starts: ['2026-10-03', '2026-10-31', '2026-11-28'] });
    const late = await p.$('#cy-phases .cy-late');
    check(!!late && (await late.innerText()).includes('延遲') && (await late.innerText()).includes('4 天'), 'late: 延遲 4 天 after the bar (predicted 12/26)');
    check((await p.$$('#cy-phases .now')).length === 1, 'only the late block is marked today');
    check(!(await p.innerText('#cy-phases')).includes('null'), 'late: no stray text in the bar');
    await p.evaluate(() => { const c = document.getElementById('cycle-card'); window.scrollTo(0, c.getBoundingClientRect().top + scrollY - 140); });
    await p.waitForTimeout(100); await p.screenshot({ path: 'cycle-phases-dark.png' });
    check(!p.errs.length, 'late: no page errors ' + p.errs.join(' | '));
    await ctx.close();
  }
  // no periods yet: no bar
  {
    const { ctx, p } = await open('light', { starts: [] });
    check(await p.isHidden('#cy-phases'), 'no data: no bar');
    await ctx.close();
  }
  await b.close();
})().catch((e) => { console.error(e); process.exit(1); });
