// 一餐多張照片: choose several photos at once (at most 6), take one away, add more; the meal keeps photos + photo;
// the meal row shows "+N"; the editor adds and removes; 美食手帳 shows one sticker per photo, each moves on its own,
// and the big view steps through the meal's photos. An older record with just `photo` still works.
const { chromium } = require('playwright');
const path = require('path');
const H = require('./helpers');
const { check, ready } = H;
const I = (n) => path.join(H.ROOT, 'icons', n);
const IMGS = ['icon-512.png', 'icon-192.png', 'apple-touch-icon.png', 'icon-maskable-512.png'].map(I);
(async () => {
  const b = await chromium.launch();
  for (const scheme of ['light', 'dark']) {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, colorScheme: scheme });
    await ctx.clock.install({ time: new Date('2026-12-30T19:30:00') });
    await ctx.addInitScript(() => {
      if (sessionStorage.getItem('seeded')) return; sessionStorage.setItem('seeded', '1');
      localStorage.setItem('dailyRecord.day.2026-12-29', JSON.stringify({ date: '2026-12-29', updatedAt: '2026-12-29T12:00:00Z',
        meals: [{ type: '晚餐', time: '19:00', food: '餛飩湯', feel: '', photo: 'pelsewhere1', nut: { kcal: 415 } }] }));
    });
    const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
    await p.route('**/*', (r) => H.local(r.request().url()) ? r.continue() : r.abort());
    await p.goto(H.page()); await ready(p); await p.evaluate(() => show('food')); await p.waitForTimeout(150);
    check(await p.getAttribute('#m-pic-in', 'multiple') !== null, 'the picker allows several photos');
    if (scheme === 'light') {
      await p.setInputFiles('#m-pic-in', IMGS.slice(0, 3)); await p.waitForFunction(() => document.querySelectorAll('#m-pic-list img').length === 3);
      check((await p.innerText('#m-pic-n')) === '已選 3 張' && (await p.innerText('#m-pic-l')).includes('再加照片'), 'three chosen at once');
      check(await p.isHidden('#m-pic-msg'), 'several at once: no one-at-a-time tip');
      await p.setInputFiles('#m-pic-in', IMGS[3]); await p.waitForFunction(() => document.querySelectorAll('#m-pic-list img').length === 4);
      check(true, 'one more added');
      const ids = await p.evaluate(() => pendingPhotos.map((x) => x.id));
      await p.click('#m-pic-list .m-pics-it:nth-child(2) .m-pics-x');
      check(await p.evaluate(() => pendingPhotos.length) === 3 && (await p.innerText('#m-pic-n')) === '已選 3 張', 'second one taken away');
      await p.fill('#m-food', '泰式酸辣蝦湯、炒飯、芒果糯米'); await p.click('#m-add'); await p.waitForTimeout(200);
      const m = await p.evaluate(() => draft.meals[draft.meals.length - 1]);
      check(JSON.stringify(m.photos) === JSON.stringify([ids[0], ids[2], ids[3]]) && m.photo === ids[0], 'meal keeps 3 photos, photo = the first: ' + JSON.stringify(m.photos));
      check(await p.isHidden('#m-pic') && (await p.innerText('#m-pic-l')).startsWith('🖼️ 加入多張照片'), 'form ready again');
      check((await p.innerText('#meals .meal-pic-n')) === '+2', 'meal row shows +2');
      // a picker that returns one photo at a time: tip once, then one more and one more
      await p.setInputFiles('#m-pic-in', IMGS[0]); await p.waitForFunction(() => document.querySelectorAll('#m-pic-list img').length === 1);
      check((await p.innerText('#m-pic-msg')).includes('加入多張照片') && (await p.innerText('#m-pic-msg')).includes('Safari'), 'one photo back: tip on how to add the rest');
      for (const f of IMGS.slice(1, 3)) await p.setInputFiles('#m-pic-in', f);
      await p.waitForFunction(() => document.querySelectorAll('#m-pic-list img').length === 3);
      check((await p.innerText('#m-pic-sub')).includes('還可以加 3 張'), 'one by one: 3 chosen, room for 3 more');
      for (let i = 0; i < 3; i++) await p.click('#m-pic-list .m-pics-x');
      await p.setInputFiles('#m-pic-in', IMGS[0]); await p.waitForFunction(() => document.querySelectorAll('#m-pic-list img').length === 1);
      check(await p.isHidden('#m-pic-msg'), 'the tip shows only once');
      await p.click('#m-pic-list .m-pics-x');
      // at most 6
      await p.setInputFiles('#m-pic-in', [...IMGS, ...IMGS]); await p.waitForFunction(() => document.querySelectorAll('#m-pic-list img').length === 6);
      check((await p.innerText('#m-pic-msg')).includes('最多 6 張') && await p.isHidden('#m-pic-l'), '8 chosen: 6 kept, says so, no more button');
      for (let i = 0; i < 6; i++) await p.click('#m-pic-list .m-pics-x');
      check(await p.isHidden('#m-pic'), 'all taken away');
      // editor: take one away, add two
      await p.evaluate(() => { editingMeal = draft.meals[draft.meals.length - 1]; paintMeals(); });
      await p.waitForSelector('.mealedit-pic');
      check((await p.$$('.mealedit-pic .m-pics-it')).length === 3, 'editor shows the 3 photos');
      await p.click('.mealedit-pic .m-pics-it:nth-child(3) .m-pics-x');
      await p.setInputFiles('#me-pic-in', IMGS.slice(1, 3)); await p.waitForFunction(() => document.querySelectorAll('.mealedit-pic .m-pics-it').length === 4);
      await p.click('.mealedit .btn.primary'); await H.waitSaved(p);
      const m2 = await p.evaluate(() => draft.meals[draft.meals.length - 1]);
      check(m2.photos.length === 4 && m2.photos[0] === ids[0] && m2.photos[1] === ids[2] && !m2.photos.includes(ids[3]), 'editor: one away, two added');
      // notebook
      await p.evaluate(() => show('nb')); await p.waitForTimeout(400);
      const st = await p.$$eval('#nb-board .nb-st', (x) => x.map((e) => e.querySelector('.nb-name').textContent));
      check(st.length === 4 && st[0].includes('1/4') && st[3].includes('4/4'), 'one sticker per photo: ' + JSON.stringify(st));
      const s2 = p.locator('#nb-board .nb-st').nth(1), bb = await s2.boundingBox();
      await p.mouse.move(bb.x + 40, bb.y + 40); await p.mouse.down(); await p.mouse.move(bb.x + 70, bb.y + 160, { steps: 8 }); await p.mouse.up(); await p.waitForTimeout(150);
      const m3 = await p.evaluate(() => draft.meals[draft.meals.length - 1]);
      check(m3.np && m3.np[0] && m3.np[0].y > 0 && m3.nx == null, 'second sticker moved on its own (np[0])');
      await H.waitSaved(p);
      await p.locator('#nb-board .nb-st').nth(2).click(); await p.waitForTimeout(200);
      check(await p.isVisible('#nbbig-nav') && (await p.innerText('#nbbig-pos')) === '3 / 4', 'big view opens at that photo');
      await p.click('#nbbig-next'); check((await p.innerText('#nbbig-pos')) === '4 / 4', '› next');
      await p.click('#nbbig-next'); check((await p.innerText('#nbbig-pos')) === '1 / 4', 'wraps around');
      await p.keyboard.press('ArrowLeft'); check((await p.innerText('#nbbig-pos')) === '4 / 4', '← key');
      await p.waitForFunction(() => document.querySelector('#nbbig-pic img'));
      await p.click('#nbbig-close');
      await p.reload(); await ready(p); await p.evaluate(() => show('nb')); await p.waitForTimeout(400);
      const m4 = await p.evaluate(() => draft.meals[draft.meals.length - 1]);
      check(m4.photos.length === 4 && m4.np[0].y === m3.np[0].y, 'photos and spot kept after reload');
      // an older record with just photo
      await p.click('#nb-week [data-d="2026-12-29"]'); await p.waitForTimeout(300);
      check((await p.$$('#nb-board .nb-st')).length === 1 && !(await p.innerText('#nb-board .nb-name')).includes('/'), 'older record: one sticker, no 1/1');
      await p.click('#nb-board .nb-st'); check(await p.isHidden('#nbbig-nav'), 'no ‹ › for one photo'); await p.click('#nbbig-close');
      await p.evaluate(() => goto('2026-12-30')); await p.evaluate(() => show('nb')); await p.waitForTimeout(400);
    } else {
      await p.setInputFiles('#m-pic-in', IMGS.slice(0, 3)); await p.waitForFunction(() => document.querySelectorAll('#m-pic-list img').length === 3);
      await p.fill('#m-food', '泰式酸辣蝦湯'); await p.waitForTimeout(200);
    }
    await p.screenshot({ path: 'multiphoto-' + scheme + '.png', fullPage: true });
    if (scheme === 'dark') { await p.click('#m-add'); await p.evaluate(() => show('nb')); await p.waitForTimeout(400); await p.screenshot({ path: 'multiphoto-nb-dark.png', fullPage: true }); }
    check(!errs.length, scheme + ': no page errors ' + errs.join(' | '));
    await ctx.close();
  }
  await b.close();
})().catch((e) => { console.error(e); process.exit(1); });
