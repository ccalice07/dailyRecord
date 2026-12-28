// PWA on a self-hosted copy: manifest, icons, service worker, and the app opening offline.
const fs = require('fs'), path = require('path');
const { chromium, devices } = require('playwright');
const { page, check, ORIGIN } = require('./helpers');
(async () => {
  page();
  const root = path.join(__dirname, '..');
  const m = JSON.parse(fs.readFileSync(path.join(root, 'manifest.webmanifest'), 'utf8'));
  check(m.display === 'standalone' && m.start_url && m.icons.some((i) => i.sizes === '512x512' && i.purpose === 'maskable'), 'manifest: standalone, start_url, maskable icon');
  check(m.icons.every((i) => fs.existsSync(path.join(root, i.src))), 'manifest icons exist');
  // Android home-screen shortcuts (long-press the icon) use the app's own link actions
  check(m.shortcuts && m.shortcuts.map((x) => x.url.split('#')[1]).join() === 'water,sleep,wake' && m.shortcuts.every((x) => x.icons.every((i) => fs.existsSync(path.join(root, i.src)))), 'shortcuts: water, sleep, wake');
  // every file the app loads is in the offline cache list
  const sw = fs.readFileSync(path.join(root, 'sw.js'), 'utf8'), html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  const used = [...html.matchAll(/src="(js\/[^"]+)"/g)].map((x) => x[1]).concat(fs.readdirSync(path.join(root, 'js/lib')).filter((f) => f.endsWith('.js')).map((f) => 'js/lib/' + f));
  const missing = used.filter((f) => !sw.includes('"' + f + '"'));
  check(!missing.length, 'sw.js caches every script: missing ' + missing.join(', '));

  const b = await chromium.launch();
  const ctx = await b.newContext({ ...devices['Pixel 7'] }); await ctx.addInitScript(() => { window.__testSkipTerms = true; }); // localhost is a secure context, like GitHub Pages
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  await p.goto(ORIGIN + '/index.html');
  await p.click('#intro-skip'); // new journal: skip the first-visit intro
  check(await p.evaluate(() => navigator.serviceWorker.ready.then((r) => !!r.active)), 'service worker active');
  check(await p.evaluate(async () => (await fetch(document.querySelector('link[rel=manifest]').href)).ok), 'manifest linked');
  await p.reload(); await require('./helpers').ready(p); // let the worker control the page and fill the cache
  await ctx.setOffline(true);
  await p.reload(); await require('./helpers').ready(p);
  check(await p.isVisible('#view-day') && (await p.textContent('#apptitle')).includes('健康日誌') && !(await p.isVisible('#fatal')), 'opens offline');
  await p.locator('#menubtn').click();
  check(await p.isVisible('#menu'), 'offline: menu works');
  check(!errs.length, 'no page errors: ' + errs.join(' | '));
  await b.close();
})();
