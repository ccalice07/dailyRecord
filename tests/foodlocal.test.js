// Without AI (the App, GitHub Pages): meals get numbers from the built-in table, typing shows suggestions,
// an unknown meal offers 「自己填」, and nothing on the food page mentions Claude.
const { chromium } = require('playwright');
const H = require('./helpers');
const { check } = H;
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
  await ctx.addInitScript(() => { window.__testSkipIntro = true; });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  await p.route('**/*', (r) => H.local(r.request().url()) ? r.continue() : r.abort());
  await p.goto(H.page({ noai: true })); await H.ready(p);
  await p.evaluate(() => show('food')); await p.waitForTimeout(200);

  await p.locator('#m-food').pressSequentially('雞腿便');
  await p.waitForTimeout(100);
  check(await p.isVisible('#m-sug') && (await p.innerText('#m-sug')).includes('雞腿便當'), 'typing shows built-in suggestions');
  await p.locator('#m-sug button', { hasText: '雞腿便當' }).first().click();
  check(await p.inputValue('#m-food') === '雞腿便當' && await p.isHidden('#m-sug'), 'tapping a suggestion fills the name');
  await p.locator('#m-food').pressSequentially('、無糖豆');
  await p.locator('#m-sug button', { hasText: '無糖豆漿' }).first().click();
  check(await p.inputValue('#m-food') === '雞腿便當、無糖豆漿', 'second food replaces only the last part');
  await p.screenshot({ path: 'foodlocal-sug.png' });
  await p.click('#m-add'); await p.waitForTimeout(300);
  const txt = await p.innerText('#meals');
  check(/約 \d+ 大卡/.test(txt) && txt.includes('內建參考值'), 'meal gets built-in numbers: ' + txt.split('\n').slice(0, 3).join(' / '));
  const kcal = await p.evaluate(() => draft.meals[0].nut.kcal);
  check(kcal === await p.evaluate(() => nutFromText('雞腿便當').kcal + nutFromText('無糖豆漿').kcal), 'both foods counted (' + kcal + ' kcal)');
  check(await p.isHidden('#m-sug'), 'suggestions hidden after adding');

  await p.fill('#m-food', '阿嬤的神秘燉菜'); await p.click('#m-add'); await p.waitForTimeout(300);
  const miss = p.locator('#meals .nutbtn', { hasText: '自己填' });
  check(await miss.count() === 1, 'unknown meal offers 自己填');
  await miss.click(); await p.waitForTimeout(200);
  check(await p.locator('.mealedit').count() === 1, '自己填 opens the editor');
  await p.locator('.mealedit input[type=number]').first().fill('500');
  await p.click('.mealedit .btn.primary'); await p.waitForTimeout(300);
  check(await p.evaluate(() => draft.meals[1].nut && draft.meals[1].nut.kcal === 500 && draft.meals[1].nut.manual), 'own numbers saved');

  const pageText = await p.innerText('section.card.food');
  check(!/Claude/.test(pageText), 'no mention of Claude on the food page');
  check((await p.innerText('#nuttotal')).includes('內建參考值估算'), 'totals say 內建參考值估算');
  const cells = await p.$$eval('#nuttotal .cell', (cs) => cs.map((c) => c.lastElementChild.textContent));
  check(cells.length === 5 && cells[4] === '膳食纖維 g' && !(await p.textContent('#nuttotal .foot')).includes('纖維'), 'totals: fiber is the 5th big number, not repeated in the small line');
  const fits = await p.$eval('#nuttotal', (b) => b.scrollWidth <= b.clientWidth + 1);
  check(fits, 'five cells fit at phone width');
  await p.locator('#nuttotal').screenshot({ path: 'nuttotal.png' });
  await H.waitSaved(p);
  await p.reload(); await H.ready(p);
  check(await p.evaluate(() => (days.get(ymd(new Date())).meals || []).every((m) => !('_miss' in m))), 'no helper fields saved');
  await p.evaluate(() => show('home')); await p.waitForTimeout(200);
  check(/\d{3,} 大卡|蛋白質 \d+/.test(await p.innerText('.tiles')), 'home shows calories/protein from the table');
  check(errs.length === 0, 'no page errors ' + errs.join(' | '));
  await b.close();
})().catch((e) => { console.error(e); process.exit(1); });
