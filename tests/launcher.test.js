// Icon home: 今天 tiles first, then one 4-column 更多 grid, no sideways scrolling, every icon opens its page, the bottom bar goes home.
const { chromium } = require('playwright');
const { page, check, local } = require('./helpers');
const VIEW = { sleep: 'view-day', food: 'view-day', body: 'view-day', home: 'view-day', past: 'view-past', hist: 'view-hist', ai: 'view-ai', plan: 'view-plan', nb: 'view-nb', set: 'view-set' };
(async () => {
  const PAGE = page();
  const b = await chromium.launch();
  for (const w of [320, 360, 390, 430]) {
    const ctx = await b.newContext({ viewport: { width: w, height: 800 }, hasTouch: true });
    await ctx.addInitScript(() => { if (!sessionStorage.getItem('s')) { sessionStorage.setItem('s', '1'); localStorage.setItem('dailyRecord._profile', JSON.stringify({ sex: 'f', introDone: true })); } });
    const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
    await p.route('**/*', (r) => local(r.request().url()) ? r.continue() : r.abort());
    await p.goto(PAGE); await require('./helpers').ready(p);
    check(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), w + 'px: no sideways scrolling');
    const cols = await p.evaluate(() => [...document.querySelectorAll('.ic-grid')].map((g) => {
      const xs = [...g.children].filter((c) => c.offsetParent).map((c) => Math.round(c.getBoundingClientRect().left));
      return new Set(xs).size;
    }));
    check(cols.join() === '4', w + 'px: 更多 grid has 4 columns: ' + cols);
    check(await p.evaluate(() => document.querySelector('.tiles').getBoundingClientRect().top < document.querySelector('.launch').getBoundingClientRect().top), w + 'px: 今天 comes before 更多');
    check(await p.evaluate(() => [...document.querySelectorAll('.ic')].filter((c) => c.offsetParent).every((c) => c.scrollWidth <= c.clientWidth + 1)), w + 'px: labels fit');
    // Measured on the label itself: text cut with "…" doesn't make the button wider. English names are longer.
    const cut = () => p.evaluate(() => [...document.querySelectorAll('.ic-label')].filter((l) => l.offsetParent && (l.scrollWidth > l.clientWidth || l.scrollHeight > l.clientHeight + 1)).map((l) => l.textContent));
    check(!(await cut()).length, w + 'px: no label is cut: ' + await cut());
    await p.evaluate(() => localStorage.setItem('dailyRecord.lang', 'en')); await p.reload(); await p.waitForTimeout(600);
    check((await p.textContent('.ic[data-go="plan"] .ic-label')) === 'Workout plan' && !(await cut()).length, w + 'px: no English label is cut: ' + await cut());
    await p.evaluate(() => localStorage.removeItem('dailyRecord.lang')); await p.reload(); await p.waitForTimeout(600);
    if (w !== 390) { await ctx.close(); continue; }

    check(await p.isVisible('.profile') && (await p.textContent('#profile-sub')).includes('月'), 'profile strip with today');
    const icons = await p.$$eval('.ic', (bs) => bs.map((x, i) => ({ i, go: x.dataset.go, jump: x.dataset.jump || '', cat: x.dataset.pastcat || '', label: x.textContent.trim() })));
    check(icons.length === 7 && !icons.some((x) => ['hist', 'sleep', 'food', 'body'].includes(x.go) || (x.go === 'past' && !x.jump) || (x.go === 'set' && !x.jump)), '7 icons, none that the bottom bar or the tiles already have: ' + icons.map((x) => x.label).join(' '));
    for (const ic of icons) {
      await p.locator('.ic').nth(ic.i).tap(); await p.waitForTimeout(500);
      const page = await p.evaluate(() => document.body.dataset.page);
      let ok = page === ic.go && await p.isVisible('#' + VIEW[ic.go]) && await p.isHidden('.ic-grid');
      if (ic.jump) ok = ok && await p.evaluate((sel) => { const el = document.querySelector(sel), c = el.closest('section') || el, r = c.getBoundingClientRect(); return r.top < innerHeight && r.bottom > 0; }, ic.jump);
      if (ic.cat) ok = ok && (await p.getAttribute('[data-past="' + ic.cat + '"]', 'aria-selected')) === 'true';
      check(ok, ic.label + ' → ' + ic.go + (ic.jump ? ' ' + ic.jump : '') + ' (now ' + page + ')');
      check(await p.getAttribute('#tabbar [data-go="home"]', 'aria-current') === (ic.go === 'home' ? 'page' : 'false'), ic.label + ': bottom bar marks the page');
      await p.locator('#tabbar [data-go="home"]').tap(); await p.waitForTimeout(250);
      check(await p.isVisible('.ic-grid') && await p.evaluate(() => document.body.dataset.page) === 'home', ic.label + ': 首頁 in the bottom bar goes back');
    }
    // the bottom bar is on every page and never covers the save bar
    await p.locator('.tile[data-go="sleep"]').tap(); await p.fill('#bed', '23:00');
    await p.evaluate(() => { document.getElementById('savemsg').textContent = '已新增小睡 13:00–13:30（30 分）✓'; }); await p.waitForTimeout(100);
    const [sb, tb] = await p.evaluate(() => ['savebar', 'tabbar'].map((id) => document.getElementById(id).getBoundingClientRect().bottom));
    const tbTop = await p.evaluate(() => document.getElementById('tabbar').getBoundingClientRect().top);
    check(await p.isVisible('#savebar') && sb <= tbTop + 1 && tb >= 799, 'save bar sits above the bottom bar');
    // 男性: no 經期 icon, the grid still lines up
    await p.evaluate(() => { localStorage.setItem('dailyRecord._profile', JSON.stringify({ sex: 'm', introDone: true })); });
    await p.reload(); await require('./helpers').ready(p);
    // read through display (the page after reload may not be 首頁, and innerText of a hidden element is its whole text)
    check(await p.isHidden('#h-cycle'), '男性: no 經期 line on the 身體狀況 tile');
    check(!errs.length, 'no page errors: ' + errs.join(' | '));
    await ctx.close();
  }
  // English labels are longer: at 360 px they wrap to two lines instead of being cut off
  {
    const ctx = await b.newContext({ viewport: { width: 360, height: 800 } });
    await ctx.addInitScript(() => { localStorage.setItem('dailyRecord.lang', 'en'); localStorage.setItem('dailyRecord._profile', JSON.stringify({ sex: 'f', introDone: true })); });
    const p = await ctx.newPage();
    await p.route('**/*', (r) => local(r.request().url()) ? r.continue() : r.abort());
    await p.goto(PAGE); await p.waitForFunction(() => document.getElementById('lh-more').textContent === 'More');
    const cut = await p.evaluate(() => [...document.querySelectorAll('.ic-label')].filter((l) => l.offsetParent && (l.scrollHeight > l.clientHeight + 1 || l.scrollWidth > l.clientWidth + 1)).map((l) => l.textContent));
    check(!cut.length, 'English 360px: no label cut off ' + cut.join(','));
    check(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'English 360px: no sideways scrolling');
    await p.screenshot({ path: process.env.SHOT_DIR ? process.env.SHOT_DIR + '/home-en-360.png' : 'home-en-360.png' });
    await ctx.close();
  }
  await b.close();
})();
