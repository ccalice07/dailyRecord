// 美食手帳 free layout: drag stickers (mouse at once, touch after a long press; a swipe scrolls), notes,
// small stickers, the pen, arrow keys, 重新排列; all saved in the day record.
const { chromium } = require('playwright');
const H = require('./helpers');
const { check, ready } = H;
const today = '2026-12-30';
const rec = () => JSON.parse(localStorage.getItem('dailyRecord.day.2026-12-30') || 'null');
(async () => {
  const b = await chromium.launch();
  for (const scheme of ['light', 'dark']) {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, colorScheme: scheme, hasTouch: true });
    await ctx.clock.install({ time: new Date(today + 'T20:00:00') });
    await ctx.addInitScript((d) => {
      if (sessionStorage.getItem('seeded')) return; sessionStorage.setItem('seeded', '1');
      localStorage.setItem('dailyRecord.day.' + d, JSON.stringify({ date: d, updatedAt: d + 'T12:00:00Z', meals: [
        { type: '早餐', time: '08:00', food: '小米鍋巴麻辣味（1小包，約25g）、白色飲品（疑似鮮奶或豆漿）約250ml', feel: '', nut: { kcal: 240 } },
        { type: '午餐', time: '12:00', food: '泡菜炒豬肉片（豬肉約80g、白菜泡菜約60g）', feel: '', nut: { kcal: 660 } },
        { type: '晚餐', time: '18:30', food: '泰式酸辣蝦湯（蝦仁約80g、水煮蛋2顆、洋蔥約50g、檸檬約1顆）', feel: '', nut: { kcal: 480 } },
        { type: '點心', time: '21:00', food: '一顆百香果、一顆柳丁', feel: '', nut: { kcal: 90 } }] }));
    }, today);
    const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
    await p.route('**/*', (r) => H.local(r.request().url()) ? r.continue() : r.abort());
    await p.goto(H.page()); await ready(p); await p.evaluate(() => show('nb')); await p.waitForTimeout(300);
    const names = await p.$$eval('#nb-board .nb-name', (x) => x.map((e) => [e.textContent, e.scrollHeight <= e.clientHeight + 1]));
    check(JSON.stringify(names.map((n) => n[0])) === '["小米鍋巴麻辣味","泡菜炒豬肉片","泰式酸辣蝦湯","一顆百香果"]' && names.every((n) => n[1]), 'short names, nothing cut off: ' + JSON.stringify(names));
    if (scheme === 'light') {
      // mouse drag
      const st = p.locator('#nb-board .nb-st').nth(0), b0 = await st.boundingBox();
      await p.mouse.move(b0.x + 40, b0.y + 40); await p.mouse.down(); await p.mouse.move(b0.x + 80, b0.y + 120, { steps: 8 }); await p.mouse.up();
      await p.waitForTimeout(200);
      const m0 = await p.evaluate(() => draft.meals[0]);
      check(m0.nx > 50 && m0.ny > 40, 'mouse drag stores nx/ny: ' + m0.nx + ',' + m0.ny);
      check(await p.isHidden('#nbbig'), 'a drag is not a tap');
      await H.waitSaved(p);
      check((await p.evaluate(rec)).meals[0].nx === m0.nx, 'position saved in the day record');
      // tap still opens the big view
      await p.locator('#nb-board .nb-st').nth(1).click(); await p.waitForTimeout(150);
      check(await p.isVisible('#nbbig') && (await p.innerText('#nbbig-h')).startsWith('泡菜炒豬肉片（'), 'tap opens the big view with the full name');
      await p.click('#nbbig-close');
      // touch: a quick swipe scrolls, the sticker stays
      const cdp = await ctx.newCDPSession(p);
      const touch = async (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
      const s1 = p.locator('#nb-board .nb-st').nth(2); await s1.scrollIntoViewIfNeeded(); const bb = await s1.boundingBox();
      const before = await p.evaluate(() => [draft.meals[2].nx, scrollY]);
      await touch('touchStart', bb.x + 50, bb.y + 50);
      for (let i = 1; i <= 8; i++) await touch('touchMove', bb.x + 50, bb.y + 50 - i * 25);
      await touch('touchEnd'); await p.waitForTimeout(300);
      const after = await p.evaluate(() => [draft.meals[2].nx, scrollY]);
      check(after[0] === before[0] && after[1] > before[1], 'touch swipe scrolls the page, sticker not moved (scroll ' + before[1] + '→' + after[1] + ')');
      // touch: long press then drag moves it
      const bb2 = await s1.boundingBox();
      await touch('touchStart', bb2.x + 50, bb2.y + 50); await p.waitForTimeout(400);
      for (let i = 1; i <= 6; i++) await touch('touchMove', bb2.x + 50 + i * 8, bb2.y + 50 + i * 10);
      await touch('touchEnd'); await p.waitForTimeout(300);
      const m2 = await p.evaluate(() => draft.meals[2]);
      check(m2.nx != null && m2.ny != null, 'long press then drag moves it: ' + m2.nx + ',' + m2.ny);
      // note
      await p.evaluate(() => scrollTo(0, 0));
      await p.click('#nb-t-note'); await p.waitForTimeout(100);
      check(await p.isVisible('#nbnote'), 'note editor opens');
      await p.fill('#nbnote-t', '今天的泡菜炒豬肉超好吃 😋'); await p.click('#nbnote [data-c="p"]'); await p.click('#nbnote-ok'); await p.waitForTimeout(150);
      const nt = await p.evaluate(() => draft.nb.notes);
      check(nt.length === 1 && nt[0].t.startsWith('今天的泡菜') && nt[0].c === 'p', 'note saved with colour');
      check(await p.isVisible('#nb-board .nb-note.c-p'), 'note on the paper');
      // keyboard move
      const x0 = nt[0].x; await p.focus('#nb-board .nb-note'); await p.keyboard.press('ArrowRight'); await p.waitForTimeout(500);
      check(await p.evaluate(() => draft.nb.notes[0].x) === Math.min(x0 + 20, 800), 'arrow key moves the note by 20');
      // drag note
      const nb0 = await p.locator('#nb-board .nb-note').boundingBox();
      await p.mouse.move(nb0.x + 20, nb0.y + 15); await p.mouse.down(); await p.mouse.move(nb0.x + 20, nb0.y + 200, { steps: 6 }); await p.mouse.up(); await p.waitForTimeout(150);
      check(await p.evaluate(() => draft.nb.notes[0].y) > nt[0].y + 300, 'note dragged down');
      // edit + delete with undo
      await p.click('#nb-board .nb-note'); await p.fill('#nbnote-t', '改過的字'); await p.click('#nbnote-ok'); await p.waitForTimeout(100);
      check((await p.innerText('#nb-board .nb-note')).includes('改過的字'), 'tap a note to edit it');
      await p.click('#nb-board .nb-note'); await p.click('#nbnote-del'); await p.waitForTimeout(150);
      check(await p.evaluate(() => draft.nb.notes.length) === 0 && await p.isVisible('#undo'), 'note deleted, undo offered');
      await p.click('#undo-btn'); await p.waitForTimeout(200);
      check(await p.evaluate(() => draft.nb.notes.length) === 1 && await p.isVisible('#nb-board .nb-note'), 'undo brings it back');
      // small sticker
      await p.click('#nb-t-deco'); await p.click('#nb-decos [data-e="⭐"]'); await p.waitForTimeout(150);
      check(await p.evaluate(() => draft.nb.deco.length === 1 && draft.nb.deco[0].e === '⭐'), 'small sticker added');
      await p.click('#nb-board .nb-deco'); await p.waitForTimeout(100);
      check(await p.isVisible('#nb-board .nb-deco-x'), 'tap selects it, ✕ shown');
      await p.click('#nb-board .nb-deco-x'); await p.waitForTimeout(100);
      check(await p.evaluate(() => draft.nb.deco.length) === 0, '✕ deletes it');
      await p.click('#undo-btn'); await p.click('#nb-decos [data-e="🌸"]'); await p.waitForTimeout(150);
      // pen
      await p.evaluate(() => scrollTo(0, 0)); await p.click('#nb-t-pen');
      check(await p.isVisible('#nb-pentools') && await p.isHidden('#nb-tools'), 'pen tools shown');
      const bd = await p.locator('#nb-board').boundingBox();
      for (const off of [0, 60]) { await p.mouse.move(bd.x + 40, bd.y + 150 + off); await p.mouse.down(); await p.mouse.move(bd.x + 200, bd.y + 190 + off, { steps: 10 }); await p.mouse.up(); }
      await p.waitForTimeout(150);
      check(await p.evaluate(() => draft.nb.ink.length) === 2 && (await p.$$('#nb-board .nb-ink path')).length === 2, 'two strokes drawn: ' + await p.evaluate(() => JSON.stringify(draft.nb.ink)) + ' paths ' + (await p.$$('#nb-board .nb-ink path')).length);
      check(await p.evaluate(() => draft.meals[0].nx) === m0.nx, 'drawing over a sticker does not move it');
      await p.click('#nb-undo-ink'); await p.waitForTimeout(100);
      check(await p.evaluate(() => draft.nb.ink.length) === 1, '↶ 復原一筆');
      await p.click('#nb-pen-done');
      check(await p.isHidden('#nb-pentools') && await p.evaluate(() => getComputedStyle(document.getElementById('nb-board')).touchAction) === 'pan-y', 'done: the page scrolls again');
      await H.waitSaved(p);
      const r = await p.evaluate(rec);
      check(r.nb.notes.length === 1 && r.nb.deco.length === 2 && r.nb.ink.length === 1, 'notes, stickers, ink in the saved record');
      await p.screenshot({ path: 'notebook2-' + scheme + '.png', fullPage: true });
      // reload keeps the layout
      await p.reload(); await ready(p); await p.evaluate(() => show('nb')); await p.waitForTimeout(300);
      check(await p.evaluate(() => draft.meals[0].nx) === m0.nx && (await p.$$('#nb-board .nb-deco')).length === 2, 'layout back after reload');
      // 重新排列
      await p.click('#nb-t-reset'); await p.waitForTimeout(100);
      check(await p.evaluate(() => draft.meals.every((m) => m.nx == null)), '重新排列 clears the positions');
      // a day with only a note is kept
      await p.click('#nb-week [data-d="2026-12-29"]'); await p.waitForTimeout(300);
      await p.click('#nb-t-note'); await p.fill('#nbnote-t', '昨天沒吃什麼'); await p.click('#nbnote-ok'); await H.waitSaved(p);
      check(await p.evaluate(() => !!localStorage.getItem('dailyRecord.day.2026-12-29')), 'a day with only a note is saved');
    } else {
      await p.evaluate(() => { draft.nb = { notes: [{ id: 'n1abcd', x: 500, y: 520, t: '泰式酸辣蝦湯好酸！', c: 'b' }], deco: [{ id: 'd1abcd', x: 420, y: 60, e: '😋' }], ink: [{ id: 'k1abcd', c: '#d0577a', w: 6, p: '80,1350 200,1330 320,1360 440,1320' }] }; renderNotebook(); });
      await p.waitForTimeout(200);
      await p.screenshot({ path: 'notebook2-' + scheme + '.png', fullPage: true });
    }
    check(!errs.length, scheme + ': no page errors ' + errs.join(' | '));
    await ctx.close();
  }
  await b.close();
})().catch((e) => { console.error(e); process.exit(1); });
