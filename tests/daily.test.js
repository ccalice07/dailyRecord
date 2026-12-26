const { chromium } = require('playwright');
const { check } = require('./helpers');
(async () => {
  const PAGE = require('./helpers').page();
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
  await ctx.addInitScript(() => {
    const RD = Date; window.__now = new RD(2026, 11, 25, 15, 0).getTime();
    class FD extends RD { constructor(...a) { super(...(a.length ? a : [window.__now])); } static now() { return window.__now; } }
    window.Date = FD;
    window.__calls = 0;
    const smp = { json: async () => { window.__calls++; return { kcal: 420, protein_g: 18, carbs_g: 50, fat_g: 12, fiber_g: 2, sodium_mg: 800, assumption: '一份' }; } };
    window.claude = { use: async (n) => n === 'sample' ? smp : n === 'user' ? { id: async () => 'u1', can: async () => false } : { collection: () => ({}) } };
    if (localStorage.getItem('seeded')) return; localStorage.setItem('seeded', '1');
    const o = {}; for (let i = 1; i <= 5; i++) { const d = new RD(2026, 11, 25 - i); const k = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
      o[k] = { date: k, meals: [{ type: '午餐', food: '便當', nut: { kcal: 650, protein: 25, carbs: 80, fat: 20, fiber: 4, sodium: 1200 } }, ...(i <= 2 ? [{ type: '早餐', food: '蛋餅' }] : [])], water: 2, health: { symptoms: [] } }; }
    localStorage.setItem('dailyRecord.days', JSON.stringify(o));
  });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.route('**/*', r => require('./helpers').local(r.request().url()) ? r.continue() : r.abort());
  await p.goto(PAGE); await require('./helpers').ready(p);
  const chips = () => p.$$eval('#todo-chips button', a => a.map(x => x.textContent + '→' + x.dataset.go).join(' '));
  console.log('todo:', await p.textContent('#todo-label'), await chips(), '| streak:', await p.textContent('#streak'), 'hidden', await p.isHidden('#streak'));
  check((await p.textContent('#todo-label')).includes('還沒記') && (await chips()).includes('早餐→food') && (await p.textContent('#streak')).includes('已連續記錄 5 天'), 'todo chips and streak');
  await p.click('#todo-chips button >> text=午餐'); console.log('chip → page:', await p.evaluate(() => document.getElementById('view-day').dataset.show));
  check(await p.evaluate(() => document.getElementById('view-day').dataset.show) === 'food', 'chip opens food page');
  // favs: pin/hide
  console.log('favs:', (await p.$$eval('#favchips .fav b', a => a.map(x => x.textContent))).join(','));
  await p.click('#fav-edit'); await p.locator('#favchips .fav').nth(1).locator('text=📌 釘選').click(); await p.waitForTimeout(100);
  console.log('after pin 蛋餅:', (await p.$$eval('#favchips .fav b', a => a.map(x => x.textContent))).join(','));
  check((await p.textContent('#favchips .fav b')) === '📌 蛋餅', 'pinned meal first');
  await p.locator('#favchips .fav').nth(1).locator('text=隱藏').click(); await p.waitForTimeout(100);
  console.log('after hide 便當:', (await p.$$eval('#favchips .fav b', a => a.map(x => x.textContent))).join(','), '| reset link:', await p.isVisible('#favchips .linkbtn'));
  check(!(await p.innerText('#favchips')).includes('便當') && await p.isVisible('#favchips .linkbtn'), 'hidden meal gone, reset link shown');
  await p.click('#favchips .linkbtn'); await p.click('#fav-edit');
  console.log('restored:', (await p.$$eval('#favchips .fav b', a => a.map(x => x.textContent))).join(','), '| profile:', await p.evaluate(() => localStorage.getItem('dailyRecord._profile')));
  // add 便當 via fav, then edit it
  await p.click('#favchips .fav >> nth=1'); await p.waitForTimeout(100);
  await p.click('[aria-label="修改這一餐"]'); await p.fill('.mealedit input[type=text] >> nth=0', '便當（飯半碗）'); await p.selectOption('.mealedit select', '午餐');
  await p.click('.mealedit .check input'); await p.click('text=儲存修改'); await p.waitForTimeout(300);
  console.log('edited:', (await p.innerText('#meals')).replace(/\n/g, ' '), '| calls:', await p.evaluate(() => window.__calls));
  check((await p.innerText('#meals')).includes('便當（飯半碗）') && (await p.evaluate(() => window.__calls)) === 1, 'meal edited and re-estimated once');
  console.log('pinned list:', (await p.$$eval('#favchips .fav b', a => a.map(x => x.textContent))).join(','));
  await p.waitForTimeout(1200);
  await p.click('#tabbar [data-go="home"]');
  console.log('todo after lunch:', await p.textContent('#todo-label'), await chips(), '| streak:', await p.textContent('#streak'));
  check(!(await chips()).includes('午餐') && (await p.textContent('#streak')).includes('6 天'), 'lunch no longer missing, streak 6');
  check(await p.isHidden('#datebar'), '首頁 has no date bar (always today)');
  await p.click('#menubtn'); await p.click('#menu [data-go="food"]'); await p.click('#prev'); await p.waitForTimeout(300);
  await p.click('#tabbar [data-go="home"]'); await p.waitForTimeout(300);
  check(await p.inputValue('#date') === await p.evaluate(() => ymd(new Date())) && (await p.textContent('#streak')).includes('6 天'), 'back on 首頁 → today again');
  await p.click('#menubtn'); await p.click('#menu [data-go="food"]'); await p.screenshot({ path: 'daily-food.png', fullPage: true });
  await p.click('#tabbar [data-go="home"]'); await p.screenshot({ path: 'daily-home.png' });
  console.log('errs', errs); await b.close();
})();
