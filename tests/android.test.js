// Android (Pixel 7, Chromium, touch): the checklist for "layout broken" and "taps do nothing".
const { chromium, devices } = require('playwright');
const { page, check, menuGo, local, ORIGIN } = require('./helpers');
(async () => {
  page(); // writes tests/.page.html and starts the server; this test opens index.html itself, like GitHub Pages
  const URL = ORIGIN + '/index.html';
  const b = await chromium.launch();
  const route = (p, block) => p.route('**/*', (r) => { const u = r.request().url(); return local(u) && !(block && u.includes(block)) ? r.continue() : r.abort(); });
  const ctx = await b.newContext({ ...devices['Pixel 7'] }); await ctx.addInitScript(() => { window.__testSkipTerms = true; });
  await ctx.addInitScript(() => { if (!sessionStorage.getItem('s')) { sessionStorage.setItem('s', '1'); localStorage.setItem('dailyRecord._profile', JSON.stringify({ sex: 'f' })); } });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  await route(p); await p.goto(URL); await require('./helpers').ready(p);

  // layout
  const geo = await p.evaluate(() => ({ mode: document.compatMode, w: innerWidth, sw: document.documentElement.scrollWidth }));
  check(geo.mode === 'CSS1Compat' && geo.w === 412, 'standards mode at the phone width: ' + JSON.stringify(geo));
  // every visible button on each page: no sideways scroll, and a tap at its centre reaches it (not a fixed bar)
  for (const pg of ['home', 'sleep', 'food', 'body', 'set']) {
    if (pg !== 'home') { await p.click('#menubtn'); await menuGo(p, pg); await p.waitForTimeout(200); }
    check(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), pg + ': no sideways scrolling');
    const covered = await p.evaluate(async () => {
      const bad = [];
      document.querySelectorAll('main:not([hidden]) details').forEach((d) => { d.open = true; }); // check what's inside too
      for (const el of document.querySelectorAll('main:not([hidden]) button, main:not([hidden]) summary')) {
        if (!el.offsetParent || el.closest('[hidden]')) continue;
        el.scrollIntoView({ block: 'center' }); await new Promise((r) => requestAnimationFrame(r));
        const r = el.getBoundingClientRect(), hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
        if (r.width && !(hit && (el === hit || el.contains(hit)))) bad.push((el.id || el.textContent.trim().slice(0, 12)) + ' ← ' + (hit ? hit.id || hit.className : 'none'));
      }
      return bad;
    });
    check(!covered.length, pg + ': no button covered: ' + covered.join(' | '));
  }
  // date/time fields are the same height as other inputs
  await p.click('#menubtn'); await menuGo(p, 'sleep');
  const hs = await p.evaluate(() => [document.getElementById('bed').offsetHeight, document.getElementById('wakeups').offsetHeight]);
  check(hs[0] === 44 && Math.abs(hs[0] - hs[1]) <= 2, 'time and number fields line up: ' + hs);

  // taps (touch, not mouse clicks)
  await p.click('#menubtn'); await menuGo(p, 'food');
  const w0 = await p.textContent('#water');
  await p.locator('[aria-label="多一杯"]').first().tap(); await p.waitForTimeout(150);
  check(Number(await p.textContent('#water')) === Number(w0) + 1, 'tap: water +1');
  await p.locator('#m-food').tap(); await p.keyboard.type('牛肉麵'); await p.locator('#m-add').tap(); await p.waitForTimeout(200);
  check((await p.innerText('#meals')).includes('牛肉麵'), 'tap: meal added');
  await p.click('#menubtn'); await menuGo(p, 'body');
  await p.locator('#mood button').nth(3).tap(); await p.waitForTimeout(100);
  check(await p.locator('#mood button').nth(3).getAttribute('aria-pressed') === 'true', 'tap: mood chosen');

  // copying when the clipboard is refused (sandboxed frames, in-app browsers): the text is shown to copy by hand
  await p.evaluate(() => { Object.defineProperty(navigator, 'clipboard', { value: { writeText: () => Promise.reject(new Error('NotAllowedError')) } }); });
  await p.click('#menubtn'); await menuGo(p, 'set');
  await p.locator('#bk-copy').tap(); await p.waitForTimeout(300);
  check(await p.isVisible('#bk-out') && (await p.inputValue('#bk-out')).includes('health-journal'), 'clipboard refused: backup text shown');
  check(!(await p.isVisible('#fatal')), 'no startup warning on a working page');
  console.log('errs', errs); check(!errs.length, 'no page errors');

  // LINE's in-app browser: a notice explains how to open Chrome
  const line = await b.newContext({ ...devices['Pixel 7'], userAgent: devices['Pixel 7'].userAgent + ' Line/13.1.0' }); await line.addInitScript(() => { window.__testSkipTerms = true; });
  const q = await line.newPage(); await route(q); await q.goto(URL); await q.waitForTimeout(600);
  check(await q.isVisible('#intro'), 'new journal: first-visit intro'); await q.locator('#intro-skip').tap(); await q.waitForTimeout(200);
  check(await q.isVisible('#inapp') && (await q.textContent('#inapp-text')).includes('LINE'), 'in-app browser notice');
  await q.click('#inapp-x'); check(!(await q.isVisible('#inapp')), 'notice can be dismissed');

  // the module can't load (old browser, blocked file): a clear message instead of dead buttons
  const broken = await b.newContext({ ...devices['Pixel 7'] }); await broken.addInitScript(() => { window.__testSkipTerms = true; });
  const r = await broken.newPage(); await route(r, 'js/lib/'); await r.goto(URL); await r.waitForTimeout(800);
  check(await r.isVisible('#fatal'), 'startup failure shows a message');
  await b.close();
})();
