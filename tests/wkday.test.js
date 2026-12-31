// 運動計畫: tap a day of the week → what was done (修改 → that day's 身體狀況 → ← 回運動計畫), or for a day still
// to come what is planned, with a select that changes that weekday in the week plan.
const { chromium } = require('playwright');
const H = require('./helpers');
const { check, ready } = H;
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
  await ctx.clock.install({ time: new Date('2026-12-30T10:00:00') });        // a Wednesday
  await ctx.addInitScript(() => {
    if (sessionStorage.getItem('seeded')) return; sessionStorage.setItem('seeded', '1');
    localStorage.setItem('dailyRecord.day.2026-12-28', JSON.stringify({ date: '2026-12-28', updatedAt: '2026-12-28T12:00:00Z',
      health: { workout: 'A', exercise: 45, energy: 4, sets: { '伏地挺身': '8kg×12' }, extra: [{ name: '硬拉挺背', detail: '1kg×15' }] } }));
  });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  await p.route('**/*', (r) => H.local(r.request().url()) ? r.continue() : r.abort());
  await p.goto(H.page()); await ready(p);
  const toPlan = async () => { await p.evaluate(() => show('plan')); await p.waitForTimeout(150); };
  await toPlan();
  check(await p.locator('#wk-week button.wk-day').count() === 7, '7 day buttons');
  check((await p.textContent('#wk-week [data-d="2026-12-28"]')).includes('完成：肌力 A') && await p.getAttribute('#wk-week [data-d="2026-12-28"]', 'aria-label') === null, 'cell name: visible text plus what was done, no aria-label');
  check((await p.textContent('#wk-week [data-d="2026-12-28"] .p')) === 'A', 'visible text unchanged')

  // a past day with a record
  await p.click('#wk-week [data-d="2026-12-28"]');
  const txt = await p.innerText('#wkday');
  check(await p.isVisible('#wkday') && ['週一 12/28', '肌力 A', '45 分鐘', '伏地挺身', '8kg×12', '硬拉挺背', '1kg×15', '精神'].every((t) => txt.includes(t)), 'summary: ' + txt.replace(/\n/g, ' | '));
  check(await p.isVisible('#wkday-edit') && (await p.textContent('#wkday-edit')) === '修改' && await p.isHidden('#wkday-planrow'), 'past day: 修改, no plan select');
  await p.screenshot({ path: 'wkday-past.png' });
  await p.keyboard.press('Escape');
  check(await p.isHidden('#wkday') && await p.evaluate(() => document.activeElement.dataset.d) === '2026-12-28', 'Escape closes, focus back on the cell');

  // 修改 → that day, edit, back
  await p.click('#wk-week [data-d="2026-12-28"]'); await p.click('#wkday-edit'); await p.waitForTimeout(300);
  check(await p.evaluate(() => page) === 'body' && await p.evaluate(() => cur) === '2026-12-28', '修改 opens 身體狀況 on that day');
  check(await p.isVisible('#wk-return') && (await p.textContent('#wk-label')) === '這天的訓練', 'return button and 這天的訓練 shown');
  check(await p.isHidden('#symptoms'), 'only the training part is opened');
  const inView = await p.evaluate(() => { const r = document.querySelector('#view-day .wk').getBoundingClientRect(); return r.top >= 0 && r.top < innerHeight; });
  check(inView, 'scrolled to the workout section');
  await p.fill('#wk-set-A-0', '10kg×12'); await H.waitSaved(p);
  await p.click('#wk-return'); await p.waitForTimeout(200);
  check(await p.evaluate(() => page) === 'plan' && await p.evaluate(() => cur) === '2026-12-30', '← 回運動計畫 goes back, date back to today');
  await p.click('#wk-week [data-d="2026-12-28"]');
  check((await p.innerText('#wkday')).includes('10kg×12'), 'summary shows the edit');
  await p.click('#wkday-close');

  // hardware back from the edited day returns to 運動計畫
  await p.click('#wk-week [data-d="2026-12-28"]'); await p.click('#wkday-edit'); await p.waitForTimeout(300);
  await p.goBack(); await p.waitForTimeout(300);
  check(await p.evaluate(() => page) === 'plan', 'back button returns to 運動計畫');
  // going elsewhere drops the return button
  await p.click('#wk-week [data-d="2026-12-28"]'); await p.click('#wkday-edit'); await p.waitForTimeout(300);
  await p.evaluate(() => { show('home'); show('body'); }); await p.waitForTimeout(150);
  check(await p.isHidden('#wk-return'), 'return button gone after going elsewhere');
  await toPlan();

  // a past day without a record
  await p.click('#wk-week [data-d="2026-12-29"]');
  check((await p.innerText('#wkday')).includes('這天還沒有運動紀錄') && (await p.textContent('#wkday-edit')) === '去記錄', 'empty day: 去記錄');
  await p.click('#wkday', { position: { x: 10, y: 10 } });
  check(await p.isHidden('#wkday'), 'tapping outside closes');

  // a day still to come
  await p.click('#wk-week [data-d="2027-01-01"]');
  const ft = await p.innerText('#wkday');
  check(ft.includes('還沒到') && ft.includes('肌力 A') && ft.includes('伏地挺身') && await p.isHidden('#wkday-edit') && await p.isVisible('#wkday-plan'), 'future day: plan, exercises, select, no 修改');
  await p.screenshot({ path: 'wkday-future.png' });
  await p.selectOption('#wkday-plan', 'cardio'); await p.click('#wkday-save');
  await p.waitForFunction(() => document.getElementById('wkday-msg').textContent.startsWith('已儲存'));
  check(await p.evaluate(() => profile.weekPlan[5]) === 'cardio' && (await p.textContent('#wk-week [data-d="2027-01-01"] .p')) === '輕鬆有氧', 'week plan and cell follow');
  check((await p.innerText('#wkday')).includes('輕鬆有氧'), 'dialog shows the new plan');
  await p.click('#wkday-close');
  check(!errs.length, 'no page errors ' + errs.join(' | '));
  await b.close();
})().catch((e) => { console.error(e); process.exit(1); });
