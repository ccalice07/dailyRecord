// 拍照估算 with several photos: 加入多張照片 sends them together as one meal, the meal keeps them for 美食手帳,
// 🗑 刪除這一餐 takes it back (復原 works, photos kept). No food found: the photos wait for 加入這一餐.
// Without Claude only 加入多張照片 shows, and the photos go with a typed meal.
const { chromium } = require('playwright');
const path = require('path');
const H = require('./helpers');
const { check, ready } = H;
const IMGS = ['icon-512.png', 'icon-192.png', 'apple-touch-icon.png'].map((n) => path.join(H.ROOT, 'icons', n));
(async () => {
  const b = await chromium.launch();
  for (const scheme of ['light', 'dark']) {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, colorScheme: scheme });
    await ctx.clock.install({ time: new Date('2026-12-31T19:30:00') });
    await ctx.addInitScript(() => {
      window.__reply = { is_food: true, food: '鮮蝦沙拉、蛤蜊湯、起司蛋糕', kcal: 780, protein_g: 35, carbs_g: 60, fat_g: 40, fiber_g: 5, sodium_mg: 1500, assumption: '一人份' };
      window.claude = { use: async (n) => n === 'sample' ? Object.assign(async () => ({ text: '' }), {
        json: async (prompt, opts) => { window.__sent = { prompt, n: (opts.images || []).length }; return window.__reply; }, limits: async () => ({ images: {} }) }) : null };
    });
    const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
    await p.route('**/*', (r) => H.local(r.request().url()) ? r.continue() : r.abort());
    await p.goto(H.page()); await ready(p);
    await p.evaluate(async () => { profile.aiConsent = true; await setMeta('profile', profile); show('food'); }); await p.waitForTimeout(200);
    check(await p.isVisible('#m-photo-l') && await p.isVisible('#m-pic-l'), 'with Claude: 拍照估算 and 加入多張照片 side by side');
    check((await p.innerText('#m-pic-sub')).includes('一起估算'), 'says they are estimated together');
    check(await p.evaluate(() => !document.querySelector('.m-pic-row')), 'no separate photo field further down');
    if (scheme === 'light') {
      await p.selectOption('#m-type', '晚餐');
      await p.setInputFiles('#m-pic-in', IMGS); await p.waitForFunction(() => !$('photo-del').hidden, null, { timeout: 10000 });
      const sent = await p.evaluate(() => window.__sent);
      check(sent.n === 3 && sent.prompt.includes('這 3 張照片是使用者同一餐'), 'three photos sent together as one meal');
      const m = await p.evaluate(() => draft.meals[draft.meals.length - 1]);
      check(m.food.startsWith('鮮蝦沙拉') && m.photos.length === 3 && m.photo === m.photos[0] && m.nut.kcal === 780, 'meal added with its 3 photos');
      check((await p.innerText('#photomsg')).includes('780') && (await p.innerText('#photoprev-n')) === '+2', 'status: kcal and +2');
      check(await p.isHidden('#m-pic'), 'nothing left waiting');
      await p.click('#photo-del'); await p.waitForTimeout(150);
      check(await p.evaluate(() => draft.meals.length) === 0 && await p.isHidden('#photostatus') && await p.isVisible('#undo'), '刪除這一餐: gone, status closed, undo offered');
      await p.click('#undo-btn'); await p.waitForTimeout(150);
      const back = await p.evaluate(() => draft.meals[0]);
      check(back && back.photos.length === 3, '復原 brings it back with the photos');
      const shown = await p.evaluate(async () => !!(await photoUrl(draft.meals[0].photos[2])));
      check(shown, 'photos still stored after undo');
      // one photo via 拍照估算, no food found: it waits for 加入這一餐
      await p.evaluate(() => { window.__reply = { is_food: false }; });
      await p.setInputFiles('#m-photo', IMGS[0]); await p.waitForFunction(() => !$('m-pic').hidden, null, { timeout: 10000 });
      check(await p.evaluate(() => window.__sent.n) === 1 && (await p.innerText('#photomsg')).includes('照片先留在下面'), 'no food: says the photo waits');
      await p.fill('#m-food', '家常菜'); await p.click('#m-add'); await p.waitForTimeout(200);
      const m2 = await p.evaluate(() => draft.meals[draft.meals.length - 1]);
      check(m2.food === '家常菜' && m2.photos && m2.photos.length === 1, 'typed meal keeps the photo');
      check(await p.isHidden('#photo-del'), 'no 刪除 for a meal Claude did not add');
      await H.waitSaved(p);
    } else {
      await p.setInputFiles('#m-pic-in', IMGS); await p.waitForFunction(() => !$('photo-del').hidden, null, { timeout: 10000 });
    }
    await p.evaluate(() => document.getElementById('photobox').scrollIntoView({ block: 'start' })); await p.evaluate(() => scrollBy(0, -140));
    await p.screenshot({ path: 'photoai-' + scheme + '.png' });
    check(!errs.length, scheme + ': no page errors ' + errs.join(' | '));
    await ctx.close();
  }
  // no Claude: only 加入多張照片, photos wait for the typed meal
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  await p.route('**/*', (r) => H.local(r.request().url()) ? r.continue() : r.abort());
  await p.goto(H.page()); await ready(p); await p.evaluate(() => show('food')); await p.waitForTimeout(150);
  check(await p.isHidden('#m-photo-l') && await p.isVisible('#m-pic-l') && (await p.innerText('#m-pic-sub')).includes('自己輸入'), 'no Claude: only 加入多張照片');
  await p.setInputFiles('#m-pic-in', IMGS.slice(0, 2)); await p.waitForFunction(() => document.querySelectorAll('#m-pic-list img').length === 2);
  await p.fill('#m-food', '白飯'); await p.click('#m-add'); await p.waitForTimeout(200);
  check(await p.evaluate(() => draft.meals[0].photos.length) === 2, 'no Claude: photos go with the typed meal');
  check(!errs.length, 'no Claude: no page errors ' + errs.join(' | '));
  await b.close();
})().catch((e) => { console.error(e); process.exit(1); });
