// Shared setup for the Playwright checks in this folder.
// page(): writes tests/.page.html (index.html with a <base>) and returns its URL.
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');
exports.ROOT = ROOT;
// The page loads an ES module (js/lib/index.js), which Chromium refuses over file://, so each test
// process serves the repo on 127.0.0.1. unref() lets the process exit when the test is done.
const http = require('http');
const PORT = 20000 + (process.pid % 20000);
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml' };
let server = null;
function serve() {
  if (server) return;
  server = http.createServer((req, res) => {
    const file = path.join(ROOT, decodeURIComponent(req.url.split('?')[0].split('#')[0]));
    if (!file.startsWith(ROOT) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); res.end(); return; }
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream' });
    fs.createReadStream(file).pipe(res);
  }).listen(PORT, '127.0.0.1');
  server.unref();
}
exports.ORIGIN = 'http://127.0.0.1:' + PORT;
// local(url): true for the test server (and file:); tests abort every other request.
exports.local = (url) => url.startsWith(exports.ORIGIN) || url.startsWith('file:');
exports.page = (opts) => {
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  // Two elements with one id make getElementById return the wrong one (a past bug broke adding meals).
  const ids = [...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]), seen = new Set(), dup = ids.filter((i) => seen.has(i) || !seen.add(i));
  if (dup.length) throw new Error('duplicate ids in index.html: ' + [...new Set(dup)].join(', '));
  const out = path.join(__dirname, opts && opts.terms ? '.page-terms' + (opts.noai ? '-noai' : '') + '.html' : opts && opts.intro ? '.page-intro.html' : opts && opts.noai ? '.page-noai.html' : '.page.html');
  // index.html is a full document: only a <base> is added so css/ and js/ resolve from tests/.
  if (!/^<!DOCTYPE html>/i.test(html) || !/<meta name="viewport"/.test(html)) throw new Error('index.html needs a doctype and a viewport meta (Android renders quirks mode at 980 px without them)');
  // __testSkipIntro: AI counts as agreed and the first-visit intro is skipped, unless a test opts in with
  // page({ intro: true }) (tests/intro.test.js). The app never sets it.
  // __testAI: AI buttons stay shown as on claude.ai (off it they are hidden), unless page({ noai: true }).
  // __testSkipTerms: the first-open 使用者條款 is skipped, unless page({ terms: true }) (tests/terms.test.js).
  const flag = (opts && opts.intro ? '' : '<script>window.__testSkipIntro = true;</script>') + (opts && opts.terms ? '' : '<script>window.__testSkipTerms = true;</script>') + (opts && opts.noai ? '' : '<script>window.__testAI = true;</script>');
  fs.writeFileSync(out, html.replace('<head>', '<head><base href="' + exports.ORIGIN + '/">' + flag));
  serve();
  return exports.ORIGIN + '/tests/' + path.basename(out);
};
// menuGo(p, page): go to a page the way a user would: the bottom bar for 首頁／過往記錄／週報／設定,
// otherwise the ☰ menu (opened first if it is closed).
exports.menuGo = async (p, pg) => {
  const tab = '#tabbar [data-go="' + pg + '"]';
  if (await p.locator(tab).count()) { await p.click(tab); return; }
  if (await p.isHidden('#menu')) await p.click('#menubtn');
  await p.click('#menu [data-go="' + pg + '"]');
};
// ready(p): wait until the app has loaded records and settings (js/core.js sets <html data-loaded>), plus one
// frame for the paint. Never throws: a page that cannot load (error tests) just continues after the timeout.
exports.ready = async (p, timeout = 8000) => {
  await p.waitForFunction(() => document.documentElement.dataset.loaded === '1', null, { timeout }).catch(() => {});
  await p.evaluate(() => new Promise((r) => requestAnimationFrame(() => r())));
};
// waitSaved(p): wait until the autosave has written everything (no pending edit, no save running).
exports.waitSaved = (p, timeout = 8000) => p.waitForFunction(() => !dirty && !saving, null, { timeout });
// check(ok, what): print ok/FAIL; a FAIL makes tests/run.js report the check as failed.
// 身體狀況 opens with everything but 心情, 精神 and 體重 folded: open all parts before using what's inside.
exports.openBody = (p) => p.evaluate(() => { document.querySelectorAll('#view-day [data-page="body"] details').forEach((d) => { d.open = true; }); });
// 隱私與資料管理 is folded away in settings: open it before using what's inside.
exports.openData = (p) => p.evaluate(() => { show('set'); document.getElementById('datamgmt').open = true; });
exports.check = (ok, what) => { console.log((ok ? 'ok ' : 'FAIL ') + what); if (!ok) process.exitCode = 1; };
