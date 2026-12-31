// 運動計畫 → 自訂訓練項目: delete / rename / reorder types, edit exercises, add a type; the record page, the week
// plan and history follow; reload keeps it; 恢復預設 brings the defaults back; backup + restore keeps it.
const { chromium } = require('playwright');
const H = require('./helpers');
const { check, ready } = H;
const menuGo = async (p, pg) => { await H.menuGo(p, pg); await p.waitForTimeout(150); if (await p.isVisible('#menu')) await p.keyboard.press('Escape'); await p.waitForTimeout(150); };
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
  await ctx.addInitScript(() => {
    if (sessionStorage.getItem('seeded')) return; sessionStorage.setItem('seeded', '1');
    const d = new Date(); d.setDate(d.getDate() - 3);
    const k = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
    localStorage.setItem('dailyRecord.day.' + k, JSON.stringify({ date: k, health: { workout: 'B', exercise: 45, sets: { '臀推': '20kg×12' } }, updatedAt: d.toISOString() }));
  });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  await p.route('**/*', (r) => H.local(r.request().url()) ? r.continue() : r.abort());
  await p.goto(H.page()); await ready(p);
  const types = () => p.$$eval('#wk-type button', (bs) => bs.map((x) => x.textContent));

  await menuGo(p, 'plan'); await p.click('#wk-types-edit summary');
  await p.waitForSelector('#wk-t-name-0');
  check(await p.locator('#wk-types .wk-tcard').count() === 5 && await p.isHidden('#wk-t-del-4'), 'editor: 5 types, 休息 has no delete');
  await p.click('#wk-t-del-1');                                         // 肌力 B
  check((await p.textContent('#wk-types-msg')).includes('肌力 B'), 'delete says what and that saving is needed');
  await p.fill('#wk-t-name-0', '上半身');
  await p.click('#wk-e-del-0-4');                                       // 平板支撐
  await p.click('#wk-e-add-0'); await p.fill('#wk-e-name-0-4', '二頭彎舉'); await p.fill('#wk-e-target-0-4', '3×12');
  await p.click('#wk-t-add'); await p.fill('#wk-t-name-3', '瑜伽'); await p.fill('#wk-t-min-3', '40');
  // a duplicate name is refused
  await p.fill('#wk-t-name-3', '上半身'); await p.click('#wk-t-save');
  check((await p.textContent('#wk-types-msg')).includes('重複'), 'duplicate name refused');
  await p.fill('#wk-t-name-3', '瑜伽');
  await p.locator('#wk-types-edit').screenshot({ path: 'wk-types.png' });
  await p.click('#wk-t-save');
  await p.waitForFunction(() => document.getElementById('wk-types-msg').textContent.startsWith('已儲存'), null, { timeout: 3000 }).catch(async () => console.log('msg:', await p.textContent('#wk-types-msg'), await p.evaluate(() => JSON.parse(localStorage.getItem('dailyRecord.errors') || '[]').slice(-2))));
  check(await p.evaluate(() => profile.workouts.find((t) => t.id === 'B').off === true), 'deleted type kept as off (history keeps its name)');
  const tables = await p.textContent('#wk-plans');
  check(tables.includes('上半身') && tables.includes('二頭彎舉') && !tables.includes('平板支撐') && !tables.includes('肌力 B'), 'plan tables follow');

  await p.click('#wk-plan-edit summary'); await p.waitForSelector('#wk-plan-3');
  const opts = await p.$$eval('#wk-plan-3 option', (o) => o.map((x) => x.textContent));
  check(await p.inputValue('#wk-plan-3') === 'rest' && !opts.includes('肌力 B') && opts.includes('瑜伽'), 'week plan: B day is now 休息, 瑜伽 offered');

  await menuGo(p, 'body'); await require('./helpers').openBody(p);
  check(JSON.stringify(await types()) === JSON.stringify(['上半身', '輕鬆有氧', '散步伸展', '瑜伽', '休息']), 'record page buttons: ' + (await types()).join('/'));
  await p.click('#wk-type button:has-text("上半身")');
  const sets = await p.innerText('#wk-sets');
  check(sets.includes('二頭彎舉 3×12') && !sets.includes('平板支撐'), 'chosen type shows the edited exercises');
  await p.click('#wk-type button:has-text("上半身")');
  await p.click('#wk-type button:has-text("瑜伽")');
  check(await p.isHidden('#wk-sets') && (await p.innerText('#wk-extra')).includes('做了什麼運動'), 'new type: no sets, free-form exercise list');
  await H.waitSaved(p);

  // history still names the deleted type
  await p.click('#tabbar [data-go="past"]'); await p.click('[data-past="body"]'); await p.waitForTimeout(200);
  check((await p.innerText('#pastlist')).includes('肌力 B'), 'history keeps 肌力 B for the old day');
  // a day logged with a deleted type shows that type among the buttons
  await p.evaluate(() => { show('body'); goto(shift(ymd(new Date()), -3)); });
  await p.waitForTimeout(200);
  check((await types()).includes('肌力 B'), 'old day: its deleted type is still shown');

  await p.reload(); await ready(p);
  await menuGo(p, 'body'); await require('./helpers').openBody(p);
  check((await types()).join('/') === '上半身/輕鬆有氧/散步伸展/瑜伽/休息', 'kept after reload');

  // backup → a fresh phone → restore keeps the types and the week plan
  await menuGo(p, 'plan'); await p.click('#wk-plan-edit summary'); await p.waitForSelector('#wk-plan-2 option >> text=瑜伽', { state: 'attached' }); await p.selectOption('#wk-plan-2', await p.$eval('#wk-plan-2 option:has-text("瑜伽")', (o) => o.value));
  await p.click('#wk-plan-save'); await p.waitForFunction(() => document.getElementById('wk-plan-msg').textContent.startsWith('已儲存課表'));
  const backup = await p.evaluate(async () => JSON.stringify({ app: 'health-journal', v: 1, days: await allRecords(), profile, inbody }));
  {
    const c2 = await b.newContext({ viewport: { width: 390, height: 844 } }); const q = await c2.newPage();
    await q.route('**/*', (r) => H.local(r.request().url()) ? r.continue() : r.abort());
    await q.goto(H.page()); await ready(q);
    await H.openData(q); await q.click('#bk-restore summary'); await q.fill('#bk-in', backup); await q.click('#bk-go'); await q.click('#bk-go');
    await q.waitForFunction(() => /已還原/.test(document.getElementById('bk-in-msg').textContent));
    await menuGo(q, 'body'); await require('./helpers').openBody(q);
    check((await q.$$eval('#wk-type button', (bs) => bs.map((x) => x.textContent))).join('/') === '上半身/輕鬆有氧/散步伸展/瑜伽/休息', 'restore keeps the types');
    check(await q.evaluate(() => wk(weekPlan()[2]).name) === '瑜伽', 'restore keeps the week plan');
    await c2.close();
  }

  await menuGo(p, 'plan'); await p.click('#wk-types-edit summary'); await p.click('#wk-t-reset');
  await p.waitForFunction(() => document.getElementById('wk-types-msg').textContent.startsWith('已恢復'));
  await menuGo(p, 'body'); await require('./helpers').openBody(p);
  check((await types()).join('/') === '肌力 A/肌力 B/輕鬆有氧/散步伸展/休息' && !(await p.evaluate(() => 'workouts' in profile)), '恢復預設');
  check(!errs.length, 'no page errors ' + errs.join(' | '));
  await b.close();
})().catch((e) => { console.error(e); process.exit(1); });
