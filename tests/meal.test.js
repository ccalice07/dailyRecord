// Adding a meal by typing it (the most common action) must add it and ask Claude for an estimate.
const { chromium } = require('playwright');
const { page, check, menuGo } = require('./helpers');
(async () => {
  const PAGE = page();
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
  await ctx.addInitScript(() => {
    window.__prompts = [];
    const smp = { json: async (p) => { window.__prompts.push(String(p)); return { kcal: 700, protein_g: 30, carbs_g: 80, fat_g: 25, fiber_g: 3, sodium_mg: 1100, assumption: '一個便當' }; } };
    window.claude = { use: async (n) => n === 'sample' ? smp : null };
  });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  await p.route('**/*', (r) => require('./helpers').local(r.request().url()) ? r.continue() : r.abort());
  await p.goto(PAGE); await require('./helpers').ready(p);
  await p.click('#menubtn'); await menuGo(p, 'food');
  await p.click('#m-add'); check((await p.locator('#meals .meal').count()) === 0, 'empty text adds nothing');
  await p.fill('#m-food', '雞腿便當（飯半碗）'); await p.fill('#m-feel', '很飽'); await p.click('#m-add'); await p.waitForTimeout(400);
  const txt = await p.innerText('#meals');
  check(txt.includes('雞腿便當（飯半碗）') && txt.includes('很飽'), 'typed meal is listed');
  check(txt.includes('700 大卡'), 'nutrition estimate shown');
  check((await p.inputValue('#m-food')) === '', 'input cleared after adding');
  await p.click('#menubtn'); // the hints are refreshed when the menu opens
  check(!(await p.textContent('#m-food-hint')).includes('雞腿') && (await p.textContent('#m-food-hint')).includes('1 餐'), 'menu hint counts the meal');
  await p.keyboard.press('Escape');
  await p.waitForTimeout(1300);
  const saved = await p.evaluate(() => Object.values(JSON.parse(JSON.stringify(Object.fromEntries(Object.keys(localStorage).filter((k) => k.startsWith('dailyRecord.day.')).map((k) => [k.slice(16), JSON.parse(localStorage.getItem(k))]))) || '{}'))[0]);
  check(saved && saved.meals && saved.meals[0].food === '雞腿便當（飯半碗）', 'meal auto-saved');
    // delete the meal, then undo
  const before = await p.locator('#meals .meal').count();
  await p.locator('#meals .meal').first().locator('button[aria-label="刪除這一餐"]').click();
  check(await p.locator('#meals .meal').count() === before - 1, 'meal deleted');
  check(await p.isVisible('#undo') && (await p.textContent('#undo-msg')).includes('已刪除'), 'undo bar shown');
  await p.click('#undo-btn');
  check(await p.locator('#meals .meal').count() === before, 'undo brings the meal back');
  check(!(await p.isVisible('#undo')), 'undo bar hidden after undo');
  // correct the nutrition by hand: locked, and reused next time without asking Claude
  await p.locator('#meals .meal').first().locator('button[aria-label="修改這一餐"]').click();
  await p.fill('.mealedit [data-k="kcal"]', '800'); await p.fill('.mealedit [data-k="protein"]', '45');
  await p.click('.mealedit .btn.primary');
  check((await p.innerText('#meals')).includes('約 800 大卡') && (await p.innerText('#meals')).includes('手動修正'), 'manual nutrition shown and locked');
  const calls = await p.evaluate(() => window.__prompts.length);
  await p.fill('#m-food', '雞腿便當（飯半碗）'); await p.click('#m-add'); await p.waitForTimeout(200);
  check((await p.locator('#meals .meal', { hasText: '800 大卡' }).count()) === 2, 'same food reuses the manual value');
  check((await p.evaluate(() => window.__prompts.length)) === calls, 'no AI call for a known food');
console.log('errs', errs); await b.close();
})();
