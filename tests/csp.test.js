// js/guard.js sets a Content-Security-Policy on the self-hosted copy only: the app runs with no violations,
// an injected inline script does not run, and inside a frame (claude.ai) no policy is added.
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const { check, local, ORIGIN, page } = require('./helpers');
(async () => {
  page(); // starts the test server
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 } }); await ctx.addInitScript(() => { window.__testSkipTerms = true; });
  await ctx.addInitScript(() => { window.__csp = []; document.addEventListener('securitypolicyviolation', (e) => window.__csp.push(e.violatedDirective + ' ' + e.blockedURI)); });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  await p.route('**/*', (r) => local(r.request().url()) ? r.continue() : r.abort());
  await p.goto(ORIGIN + '/index.html'); await require('./helpers').ready(p);
  check(await p.evaluate(() => !!document.querySelector('meta[http-equiv="Content-Security-Policy"]')), 'top level: CSP meta added');
  if (await p.isVisible('#intro')) await p.click('#intro-skip');
  // use the app a bit: icons, a meal, the charts, settings
  await p.click('.tile[data-go="food"]'); await p.fill('#m-food', '燕麥牛奶'); await p.click('#m-add');
  await p.click('#tabbar [data-go="past"]'); await p.click('#tabbar [data-go="set"]'); await p.click('#tabbar [data-go="home"]');
  await p.waitForTimeout(300);
  check(await p.isVisible('.ic-grid') && await p.isHidden('#fatal'), 'app works under the policy');
  const v = await p.evaluate(() => window.__csp.slice());
  check(!v.length, 'no violations while using the app: ' + v.join(' | '));
  const ran = await p.evaluate(() => new Promise((r) => { window.__inl = false; const s = document.createElement('script'); s.textContent = 'window.__inl = true'; document.body.appendChild(s); setTimeout(() => r(window.__inl), 50); }));
  check(ran === false, 'injected inline script is blocked');
  check(!errs.length, 'no page errors: ' + errs.join(' | '));

  // framed (like claude.ai): no policy from us
  const frame = path.join(__dirname, '.frame.html');
  fs.writeFileSync(frame, '<!doctype html><iframe src="/index.html" style="width:390px;height:700px"></iframe>');
  const q = await ctx.newPage();
  await q.route('**/*', (r) => local(r.request().url()) ? r.continue() : r.abort());
  await q.goto(ORIGIN + '/tests/.frame.html'); await q.waitForTimeout(1200);
  const f = q.frames().find((x) => x.url().endsWith('/index.html'));
  check(f && await f.evaluate(() => !document.querySelector('meta[http-equiv="Content-Security-Policy"]')), 'in a frame: no CSP meta');
  await b.close();
})();
