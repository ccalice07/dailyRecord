// 美食手帳: 「📷 加照片」 keeps the photo in IndexedDB only, the notebook shows it as a sticker, and photos go away
// with their meal or with 刪除全部資料.
const { chromium } = require('playwright');
const path = require('path');
const H = require('./helpers');
const { check, ready } = H;
const IMG = path.join(H.ROOT, 'icons', 'icon-512.png');
const idbCount = (p) => p.evaluate(() => new Promise((res) => { const r = indexedDB.open('dailyRecord.photos', 1); r.onsuccess = () => { try { const q = r.result.transaction('photos').objectStore('photos').count(); q.onsuccess = () => res(q.result); } catch (e) { res(-1); } }; r.onerror = () => res(-2); }));
(async () => {
  const b = await chromium.launch();
  for (const scheme of ['light', 'dark']) {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, colorScheme: scheme });
    await ctx.clock.install({ time: new Date('2026-12-30T12:30:00') });
    await ctx.addInitScript(() => {
      if (sessionStorage.getItem('seeded')) return; sessionStorage.setItem('seeded', '1');
      // yesterday: a meal whose photo was taken on another phone, and one without a photo
      localStorage.setItem('dailyRecord.day.2026-12-29', JSON.stringify({ date: '2026-12-29', updatedAt: '2026-12-29T12:00:00Z',
        meals: [{ type: '晚餐', time: '19:00', food: '餛飩湯', feel: '', photo: 'pelsewhere1', nut: { kcal: 415 } }, { type: '早餐', time: '08:00', food: '中杯無糖豆漿', feel: '', nut: { kcal: 120 } }] }));
    });
    const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
    await p.route('**/*', (r) => H.local(r.request().url()) ? r.continue() : r.abort());
    await p.goto(H.page()); await ready(p); await p.evaluate(() => show('food')); await p.waitForTimeout(150);
    if (scheme === 'light') {
      // add a photo, then the meal
      await p.setInputFiles('#m-pic-in', IMG); await p.waitForTimeout(400);
      check(await p.isVisible('#m-pic') && (await p.getAttribute('#m-pic-img', 'src')).startsWith('blob:'), 'picked photo shows in the form');
      check(await idbCount(p) === 1, 'photo stored in IndexedDB');
      await p.fill('#m-time', '08:30'); await p.fill('#m-food', '草莓'); await p.click('#m-add'); await p.waitForTimeout(300);
      check(await p.isHidden('#m-pic') && await p.isVisible('#m-pic-l'), 'form ready for the next photo');
      const meal = await p.evaluate(() => draft.meals[0]);
      check(/^p[0-9a-z]+$/.test(meal.photo || '') && meal.nut && meal.nut.kcal > 0, 'meal keeps only the photo id, kcal from the built-in table: ' + JSON.stringify(meal));
      await p.waitForTimeout(300);
      check(await p.evaluate(() => getComputedStyle(document.querySelector('#meals .meal-pic')).backgroundImage.includes('blob:')), 'thumbnail in the meal list');
      // a meal without a photo
      await p.fill('#m-food', '雞腿便當'); await p.fill('#m-time', '12:10'); await p.click('#m-add'); await H.waitSaved(p);
      const saved = await p.evaluate(() => localStorage.getItem('dailyRecord.day.2026-12-30'));
      check(!saved.includes('blob:') && !saved.includes('data:image'), 'no picture data in the day record');
    } else {
      await p.setInputFiles('#m-pic-in', IMG); await p.waitForTimeout(400);
      await p.fill('#m-time', '08:30'); await p.fill('#m-food', '草莓'); await p.click('#m-add');
      await p.fill('#m-food', '雞腿便當'); await p.fill('#m-time', '12:10'); await p.click('#m-add'); await H.waitSaved(p);
    }
    // the notebook
    await p.click('.nb-link'); await p.waitForTimeout(500);
    check(await p.isVisible('#view-nb') && await p.innerText('#pagename') === '美食手帳', 'opens 美食手帳');
    const st = await p.$$eval('#nb-board .nb-st', (x) => x.map((e) => [e.querySelector('.nb-name').textContent, e.querySelector('.nb-k').textContent, !!e.querySelector('img[src^="blob:"]')]));
    check(st.length === 2 && st[0][0] === '草莓' && st[0][2] && st[1][0] === '雞腿便當' && !st[1][2], 'stickers in time order, photo one is a picture: ' + JSON.stringify(st));
    check(/^\d+ kcal$/.test(await p.innerText('#nb-kcal')), 'kcal heading without a goal: ' + await p.innerText('#nb-kcal'));
    check((await p.innerText('#nb-count')).startsWith('已收集 1 張美食貼紙 · 這週 1 張'), 'collection count: ' + await p.innerText('#nb-count'));
    const days7 = await p.$$eval('#nb-week .nb-day', (x) => x.map((e) => [e.dataset.d, e.disabled, e.getAttribute('aria-pressed')]));
    check(days7.length === 7 && days7[0][0] === '2026-12-28' && days7[2][2] === 'true' && days7[3][1] === true, 'week Mon–Sun, today selected, future disabled');
    check(await p.isDisabled('#nb-next'), 'no next week from this week');
    await p.screenshot({ path: 'notebook-' + scheme + '.png' });
    if (scheme === 'light') {
      // yesterday: photo from another phone
      await p.click('#nb-week [data-d="2026-12-29"]'); await p.waitForTimeout(300);
      const y = await p.$$eval('#nb-board .nb-st', (x) => x.map((e) => e.querySelector('.nb-name').textContent));
      check(JSON.stringify(y) === '["中杯無糖豆漿","餛飩湯"]', 'yesterday in time order: ' + y);
      check(await p.$eval('#nb-board .nb-st >> nth=1', (e) => e.dataset.away === '1').catch(async () => (await p.$$eval('#nb-board .nb-st', (x) => x[1].dataset.away)) === '1'), 'missing photo falls back to a text sticker');
      await p.click('#nb-board .nb-st >> nth=1'); await p.waitForTimeout(200);
      check(await p.isVisible('#nbbig') && await p.isVisible('#nbbig-away') && (await p.innerText('#nbbig-meta')).includes('約 415 大卡'), 'big view says the photo is on the other phone');
      await p.click('#nbbig-edit'); await p.waitForTimeout(200);
      check(await p.isVisible('#view-day') && await p.evaluate(() => cur) === '2026-12-29' && await p.evaluate(() => page) === 'food', '到飲食頁修改 opens that day');
      // previous week, empty day
      await p.evaluate(() => show('nb')); await p.click('#nb-prev'); await p.waitForTimeout(200);
      check(await p.getAttribute('#nb-week .nb-day >> nth=0', 'data-d') === '2026-12-21' && (await p.innerText('#nb-board')).includes('這天沒有飲食記錄'), '‹ previous week');
      // calorie goal
      await p.evaluate(async () => { profile.kcalGoal = 1800; await setMeta('profile', profile); await goto('2026-12-30'); show('nb'); });
      await p.waitForTimeout(200);
      check((await p.innerText('#nb-kcal')).includes('/ 1800'), 'goal shows in the heading');
      check(await p.$eval('#nb-week [data-d="2026-12-30"] .nb-ring-fg', (c) => !!c.getAttribute('stroke-dasharray')), 'ring drawn for today');
      // open from 首頁 / menu
      await p.evaluate(() => show('home')); await p.click('.ic[data-go="nb"]'); await p.waitForTimeout(200);
      check(await p.isVisible('#view-nb'), 'home icon opens it');
      // edit: remove the photo, it is swept on the next start
      await p.evaluate(() => show('food')); await p.click('#meals .meal >> nth=0 >> button[aria-label="修改這一餐"]');
      await p.click('.mealedit-pic .linkbtn:has-text("拿掉照片")'); await p.click('.mealedit .btn.primary'); await H.waitSaved(p);
      check(await p.evaluate(() => !draft.meals.some((m) => m.photo)), 'photo removed from the meal');
      await ctx.clock.fastForward(120000);
      await p.reload(); await ready(p); await p.waitForTimeout(500); await ctx.clock.fastForward(5000); await p.waitForTimeout(500);
      check(await idbCount(p) === 0, 'unused photo swept after restart');
      // wipe clears photos
      await p.evaluate(() => show('food')); await p.setInputFiles('#m-pic-in', IMG); await p.waitForTimeout(400);
      await p.fill('#m-food', '香蕉'); await p.click('#m-add'); await H.waitSaved(p);
      check(await idbCount(p) === 1, 'new photo stored');
      await H.openData(p); await p.click('#wipe'); await p.fill('#wipe-word', '刪除'); await p.click('#wipe-go'); await p.waitForTimeout(500);
      check(await idbCount(p) === 0, '刪除全部資料 also clears photos');
    }
    check(!errs.length, scheme + ': no page errors ' + errs.join(' | '));
    await ctx.close();
  }
  // IndexedDB blocked: text still works, the page explains
  {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
    await ctx.addInitScript(() => { indexedDB.open = () => { throw new Error('blocked'); }; });
    const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
    await p.route('**/*', (r) => H.local(r.request().url()) ? r.continue() : r.abort());
    await p.goto(H.page()); await ready(p); await p.evaluate(() => show('food'));
    await p.setInputFiles('#m-pic-in', IMG); await p.waitForTimeout(400);
    check((await p.innerText('#m-pic-msg')).includes('不能存照片'), 'blocked: says photos cannot be kept');
    await p.fill('#m-food', '草莓'); await p.click('#m-add'); await p.waitForTimeout(200);
    check(await p.evaluate(() => draft.meals.length === 1 && !draft.meals[0].photo), 'blocked: the meal is still added');
    await p.evaluate(() => show('nb')); await p.waitForTimeout(300);
    check((await p.innerText('#nb-count')).includes('不能存照片') && (await p.$$('#nb-board .nb-st')).length === 1, 'blocked: notebook shows a text sticker');
    check(!errs.length, 'blocked: no page errors ' + errs.join(' | '));
    await ctx.close();
  }
  await b.close();
})().catch((e) => { console.error(e); process.exit(1); });
