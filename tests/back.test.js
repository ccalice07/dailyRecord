// The phone's back button (Android 返回鍵, iPhone swipe back) goes to 首頁 or closes ☰ instead of leaving the app;
// on 首頁 it leaves as usual. Also inside a frame, as on claude.ai.
const { chromium, devices } = require('playwright');
const fs = require('fs'), path = require('path');
const { page, check, local, ready, ORIGIN } = require('./helpers');
(async () => {
  const PAGE = page(); const b = await chromium.launch();
  const ctx = await b.newContext({ ...devices['Pixel 7'] }); await ctx.addInitScript(() => { window.__testSkipTerms = true; });
  await ctx.addInitScript(() => { if (!sessionStorage.getItem('s')) { sessionStorage.setItem('s', '1'); localStorage.setItem('dailyRecord._profile', JSON.stringify({ sex: 'f', introDone: true })); } });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  await p.route('**/*', (r) => local(r.request().url()) ? r.continue() : r.abort());
  const at = () => p.evaluate(() => document.body.dataset.page);
  const back = async () => { await p.goBack({ waitUntil: 'commit' }).catch(() => {}); await p.waitForTimeout(300); };
  const start = async (url = PAGE) => { await p.goto(ORIGIN + '/tests/helpers.js'); await p.goto(url); await ready(p); };
  const left = () => p.url().endsWith('/tests/helpers.js');

  await start();
  await p.tap('#tabbar [data-go="set"]'); await back();
  check(!left() && await at() === 'home', '設定 → back → 首頁, still in the app');
  await back(); check(left(), 'on 首頁, back leaves');

  await start();
  await p.tap('.tile[data-go="sleep"]'); await p.tap('#tabbar [data-go="past"]'); await p.tap('#tabbar [data-go="hist"]'); await back();
  check(!left() && await at() === 'home', 'three pages deep: one back → 首頁');
  await back(); check(left(), 'then back leaves');

  await start();
  await p.tap('#tabbar [data-go="set"]'); await p.tap('#menubtn'); check(await p.isVisible('#menu'), 'menu open');
  await back(); check(await p.isHidden('#menu') && await at() === 'set' && !left(), 'back closes the menu, page stays');
  await back(); check(await at() === 'home' && !left(), 'next back → 首頁');

  await start();
  await p.tap('#menubtn'); await back();
  check(await p.isHidden('#menu') && !left(), 'menu on 首頁: back closes it');
  await back(); check(left(), 'then back leaves');

  await start();
  await p.tap('#menubtn'); await p.tap('body', { position: { x: 4, y: 300 } }); await p.waitForTimeout(300);
  check(await p.isHidden('#menu'), 'menu closed by hand'); await back(); check(left(), 'menu closed by hand on 首頁: back leaves');

  await start();
  await p.tap('#tabbar [data-go="set"]'); await p.tap('#tabbar [data-go="home"]'); await p.waitForTimeout(300);
  await back(); check(left(), 'back to 首頁 by the bottom bar: back leaves (guard removed)');

  await start(PAGE + '#water'); await p.waitForTimeout(500);
  check(await p.evaluate(() => draft.water) === 1, '#water still records one cup');
  await p.tap('#tabbar [data-go="past"]'); await back();
  check(await at() === 'home' && await p.evaluate(() => draft.water) === 1, '#water then back: 首頁, no extra cup');
  check(!errs.length, 'no page errors: ' + errs);

  // framed, as on claude.ai: back pressed in the outer page reaches the app
  const frame = path.join(__dirname, '.frame.html');
  fs.writeFileSync(frame, '<!doctype html><iframe src="/index.html" style="width:390px;height:700px"></iframe>');
  const q = await ctx.newPage(); await q.route('**/*', (r) => local(r.request().url()) ? r.continue() : r.abort());
  await q.goto(ORIGIN + '/tests/.frame.html'); await q.waitForTimeout(1500);
  const f = q.frames().find((x) => x.url().endsWith('/index.html'));
  await f.tap('#tabbar [data-go="set"]'); await q.waitForTimeout(200);
  await q.evaluate(() => history.back()); await q.waitForTimeout(500);
  check(await f.evaluate(() => document.body.dataset.page) === 'home' && q.url().endsWith('.frame.html'), 'in a frame: back → 首頁');
  fs.unlinkSync(frame);
  await b.close();
})().catch((e) => { console.error(e); process.exit(1); });
