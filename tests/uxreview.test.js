// Findings of the walk-through review: empty 過往記錄 leads to the page to fill in, a message goes away with its page,
// 我起床了 is quiet until it can be used, 週報 leaves out an unknown exercise time, long exercise names fit on a phone.
const { chromium } = require('playwright');
const { page, check, menuGo, local, ready } = require('./helpers');
(async () => {
  const b = await chromium.launch(), PAGE = page();
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
  await ctx.addInitScript(() => { if (!sessionStorage.getItem('s')) { sessionStorage.setItem('s', '1'); localStorage.setItem('dailyRecord._profile', JSON.stringify({ sex: 'm' })); } });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  await p.route('**/*', (r) => local(r.request().url()) ? r.continue() : r.abort());
  await p.goto(PAGE); await ready(p);

  for (const [cat, name] of [['sleep', '睡眠'], ['food', '飲食'], ['body', '身體狀況']]) {
    await menuGo(p, 'past'); await p.click('[data-past="' + cat + '"]');
    check(await p.innerText('#past-go') === '去記' + name, 'empty ' + cat + ': a button to log it');
    await p.click('#past-go'); check(await p.evaluate(() => window.page || document.body.dataset.page) === cat, 'it opens ' + cat);
  }

  await p.evaluate(() => toast('測試訊息')); check(await p.isVisible('#toast'), 'message shown');
  await menuGo(p, 'set'); check(await p.isHidden('#toast'), 'message gone on another page');

  await menuGo(p, 'sleep');
  const border = (id) => p.evaluate((i) => getComputedStyle(document.getElementById(i)).borderColor, id);
  check(await border('stamp-wake') !== await border('stamp-bed'), '我起床了 is quiet before 我要睡了');
  check(await p.isEnabled('#stamp-wake'), 'but can be tapped: it says what to do first');
  await p.click('#stamp-bed'); await p.waitForFunction(() => !document.getElementById('stamp-cancel').hidden);
  check(await border('stamp-wake') === await border('stamp-bed'), '我起床了 stands out once the timer runs');
  await p.click('#stamp-cancel'); await p.waitForTimeout(300);

  const report = (health) => p.evaluate((h) => { const k = ymd(new Date()); days.set(k, { date: k, health: h }); renderReport(); return document.getElementById('rp-table').textContent; }, health);
  check(!(await report({ workout: 'A' })).includes('運動總時間'), 'strength day without minutes: no 運動總時間 row');
  check((await report({ workout: 'A', exercise: 40 })).includes('運動總時間40 分'), 'with minutes: the row is there');

  await menuGo(p, 'plan'); await p.click('#wk-types-edit summary');
  for (const width of [390, 360]) {
    await p.setViewportSize({ width, height: 844 });
    const cut = await p.locator('#wk-types-edit input[id^="wk-e-name-"]').evaluateAll((l) => l.filter((f) => f.scrollWidth > f.clientWidth).map((f) => f.value));
    check(!cut.length, 'exercise names fit at ' + width + ': ' + cut.join(', '));
  }
  await p.locator('#wk-types-edit').screenshot({ path: 'wk-names.png' });

  // 身體狀況 opens on 心情, 精神 and 體重; the folded parts say what the day has
  await p.evaluate(() => { days.set(ymd(new Date()), { date: ymd(new Date()), health: { workout: 'A', exercise: 40, symptoms: ['頭痛', '疲倦'], note: 'x' }, period: { flow: 3, pain: 1 } }); profile.sex = 'f'; loadDraft(); paintCycleMode(); renderCycle(); });
  await menuGo(p, 'body');
  check(await p.isVisible('#mood') && await p.isVisible('#energy') && await p.isVisible('#weight'), 'mood, energy and weight are in view');
  check(await p.isHidden('#exercise') && await p.isHidden('#symptoms') && await p.isHidden('#p-flow') && await p.isHidden('#cy-body'), 'the rest is folded, also when the day has records');
  const sum = (id) => p.textContent('#' + id);
  check(await sum('wk-more-sum') === '肌力 A・運動 40 分', 'training summary: ' + await sum('wk-more-sum'));
  check(await sum('h-more-sum') === '頭痛・疲倦・有備註', 'symptom summary: ' + await sum('h-more-sum'));
  check(await sum('period-sum') === '出血量：中量・經痛：輕微', 'period summary: ' + await sum('period-sum'));
  check((await sum('cycle-sum')).startsWith('週期第 1 天・'), 'cycle summary: ' + await sum('cycle-sum'));
  await p.click('#wk-more > summary'); await p.fill('#exercise', '55');
  check(await sum('wk-more-sum') === '肌力 A・運動 55 分', 'the summary follows the edit');
  await p.click('#prev'); await p.waitForTimeout(300);
  check(await p.isVisible('#exercise') && await sum('wk-more-sum') === '還沒記', 'another day: the open part stays open');
  await menuGo(p, 'home'); await menuGo(p, 'body'); check(await p.isHidden('#exercise'), 'folded again on the next visit');

  // 只存在這支手機: said once there is a record to lose
  { const c2 = await b.newContext({ viewport: { width: 390, height: 844 } }), q = await c2.newPage();
    await q.route('**/*', (r) => local(r.request().url()) ? r.continue() : r.abort());
    await q.goto(PAGE); await ready(q); check(await q.isHidden('#localnote'), 'no storage note on an empty journal');
    await q.click('#water-nudge-b, #w-plus >> visible=true').catch(() => q.evaluate(() => drinkOne()));
    await q.waitForFunction(() => days.size > 0 && !dirty && !saving, null, { timeout: 8000 }); await q.waitForTimeout(100);
    check(await q.isVisible('#localnote'), 'storage note after the first record');
    await q.click('#localnote-ok'); await q.reload(); await ready(q); check(await q.isHidden('#localnote'), 'dismissed for good');
    await c2.close(); }
  console.log('errs', errs); check(!errs.length, 'no page errors'); await b.close();
})();
