// Profile picture on home: tap → menu (choose / remove / go to settings); the photo is cropped to a 192×192
// JPEG kept in profile.avatar; it survives a reload; a restored backup can't put a non-image URL there.
const { chromium } = require('playwright');
const H = require('./helpers');
const { check } = H;
(async () => {
  const PAGE = H.page();
  const b = await chromium.launch();
  const open = async () => {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, hasTouch: true });
    await ctx.addInitScript(() => { window.__testSkipIntro = true; });
    const p = await ctx.newPage(); p.errs = []; p.on('pageerror', (e) => p.errs.push(e.message));
    await p.route('**/*', (r) => H.local(r.request().url()) ? r.continue() : r.abort());
    await p.goto(PAGE); await H.ready(p);
    return { ctx, p };
  };
  const { ctx, p } = await open();
  // a wide 800×600 PNG: red left half, blue right half, so the middle crop has both
  const png = Buffer.from((await p.evaluate(() => {
    const c = document.createElement('canvas'); c.width = 800; c.height = 600; const g = c.getContext('2d');
    g.fillStyle = '#f00'; g.fillRect(0, 0, 400, 600); g.fillStyle = '#00f'; g.fillRect(400, 0, 400, 600);
    return c.toDataURL('image/png');
  })).split(',')[1], 'base64');

  check(await p.isVisible('#av-btn') && await p.isHidden('#av-img'), 'icon shown before a photo is chosen');
  await p.click('#av-btn');
  check(await p.isVisible('#av-menu'), 'tap opens the menu');
  check(await p.getAttribute('#av-btn', 'aria-expanded') === 'true', 'aria-expanded true');
  check(await p.isHidden('#av-del'), 'no 移除照片 without a photo');
  check((await p.textContent('#av-pick')).trim() === '選擇照片', 'says 選擇照片');
  const menuBox = await p.locator('#av-menu').boundingBox();
  check(menuBox && menuBox.x >= 0 && menuBox.x + menuBox.width <= 390, 'menu fits the phone width');
  await p.screenshot({ path: 'avatar-menu.png' });
  await p.keyboard.press('Escape');
  check(await p.isHidden('#av-menu'), 'Escape closes the menu');
  await p.click('#av-btn'); await p.click('.profile-t b');
  check(await p.isHidden('#av-menu'), 'tapping outside closes the menu');

  // choose a photo
  await p.click('#av-btn');
  const [chooser] = await Promise.all([p.waitForEvent('filechooser'), p.click('#av-pick')]);
  await chooser.setFiles({ name: 'me.png', mimeType: 'image/png', buffer: png });
  await p.waitForFunction(() => !document.getElementById('av-img').hidden, null, { timeout: 5000 });
  const av = await p.evaluate(() => profile.avatar);
  check(/^data:image\/jpeg;base64,/.test(av) && av.length < 40000, 'saved as a small JPEG (' + av.length + ' chars)');
  const dim = await p.evaluate(() => { const i = document.getElementById('av-img'); return [i.naturalWidth, i.naturalHeight]; });
  check(dim[0] === 192 && dim[1] === 192, '192×192 (' + dim + ')');
  const px = await p.evaluate(async () => {
    const i = document.getElementById('av-img'); const c = document.createElement('canvas'); c.width = c.height = 192;
    const g = c.getContext('2d'); g.drawImage(i, 0, 0); return [g.getImageData(20, 96, 1, 1).data[0], g.getImageData(172, 96, 1, 1).data[2]];
  });
  check(px[0] > 200 && px[1] > 200, 'cropped from the middle (red left, blue right)');
  await p.screenshot({ path: 'avatar-photo.png', clip: { x: 0, y: 0, width: 390, height: 260 } });

  await p.reload(); await H.ready(p);
  check(await p.isVisible('#av-img') && await p.evaluate(() => profile.avatar) === av, 'photo still there after reload');
  await p.click('#av-btn');
  check((await p.textContent('#av-pick')).trim() === '更換照片' && await p.isVisible('#av-del'), 'menu offers 更換照片 and 移除照片');
  await p.click('#av-del'); await p.waitForTimeout(200);
  check(await p.isHidden('#av-img') && await p.evaluate(() => !('avatar' in profile)), '移除照片 goes back to the icon');

  await p.click('#av-btn'); await p.click('#av-set'); await p.waitForTimeout(200);
  check(await p.evaluate(() => document.body.dataset.page) === 'set' && await p.isVisible('#view-set'), '前往目標與設定 opens settings');
  check(p.errs.length === 0, 'no page errors ' + p.errs.join(' | '));
  await ctx.close();

  // restore: a valid picture comes back, a script URL does not
  for (const [what, avatar, keep] of [['valid', av, true], ['javascript:', 'javascript:alert(1)', false], ['svg', 'data:image/svg+xml;base64,PHN2Zz4=', false]]) {
    const { ctx, p } = await open();
    await p.evaluate(() => show('set'));
    await require('./helpers').openData(p); await p.click('#bk-restore summary');
    await p.fill('#bk-in', JSON.stringify({ app: 'health-journal', v: 1, days: { '2026-01-05': { date: '2026-01-05', water: 3, updatedAt: '2026-01-05T10:00:00Z' } }, profile: { height: 160, avatar } }));
    await p.click('#bk-go'); await p.click('#bk-go'); await p.waitForTimeout(400);
    const got = await p.evaluate(() => profile.avatar);
    check(keep ? got === avatar : got === undefined, 'restore ' + what + ' picture ' + (keep ? 'kept' : 'dropped'));
    check(await p.evaluate(() => profile.height) === 160, 'restore ' + what + ': other settings kept');
    check(await p.evaluate(() => !document.getElementById('av-img').hidden) === keep, 'restore ' + what + ': home shows ' + (keep ? 'photo' : 'icon'));
    check(p.errs.length === 0, 'restore ' + what + ': no page errors ' + p.errs.join(' | '));
    await ctx.close();
  }
  await b.close();
})().catch((e) => { console.error(e); process.exit(1); });
