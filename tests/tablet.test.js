// Tablets (Galaxy Tab, iPad) and desktop: a wider column, 6 icons a row, cards side by side; phones unchanged.
const { chromium } = require('playwright');
const { page, check, local, ready, menuGo } = require('./helpers');
(async () => {
  const PAGE = page(); const b = await chromium.launch();
  for (const [name, w, h, wrap] of [['phone', 390, 844, 560], ['Galaxy Tab portrait', 800, 1280, 800], ['iPad', 820, 1180, 820], ['Galaxy Tab landscape', 1280, 800, 1040]]) {
    const ctx = await b.newContext({ viewport: { width: w, height: h }, hasTouch: true });
    await ctx.addInitScript(() => localStorage.setItem('dailyRecord._profile', JSON.stringify({ sex: 'f', introDone: true })));
    const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
    await p.route('**/*', (r) => local(r.request().url()) ? r.continue() : r.abort());
    await p.goto(PAGE); await ready(p);
    // clientWidth: without the desktop scrollbar of this test browser (phones and tablets overlay theirs)
    const [box, vw, sb] = await p.evaluate(() => [Math.round(document.querySelector('.wrap').getBoundingClientRect().width), document.documentElement.clientWidth, innerWidth - document.documentElement.clientWidth]);
    check(Math.abs(box - Math.min(wrap, vw)) <= 1, name + ': content ' + box + 'px wide');
    check(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), name + ': no sideways scroll');
    const perRow = await p.evaluate(() => { const g = document.querySelectorAll('.ic-grid')[2]; return getComputedStyle(g).gridTemplateColumns.split(' ').length; });
    check(perRow === (w >= 768 ? 6 : 4), name + ': ' + perRow + ' icons a row');
    // the bottom bar's buttons sit under the content, not spread over the whole screen
    const [tl, tr, cl, cr] = await p.evaluate(() => { const bs = [...document.querySelectorAll('#tabbar button')], c = document.querySelector('.wrap').getBoundingClientRect();
      return [bs[0].getBoundingClientRect().left, bs[bs.length - 1].getBoundingClientRect().right, c.left, c.right]; });
    check(tl >= cl - 1 && tr <= cr + sb + 1 || w < 768, name + ': bottom bar lines up with the content');
    await menuGo(p, 'body'); await p.waitForTimeout(150);
    const [hb, pc] = await p.evaluate(() => ['.card.health', '#period-card'].map((s) => document.querySelector(s).getBoundingClientRect()).map((r) => ({ top: Math.round(r.top), left: Math.round(r.left) })));
    check(w >= 768 ? hb.top === pc.top && pc.left > hb.left : pc.top > hb.top, name + ': 身體狀況 and 經期 ' + (w >= 768 ? 'side by side' : 'stacked'));
    await menuGo(p, 'set'); await p.waitForTimeout(150);
    const tops = await p.evaluate(() => [...document.querySelectorAll('#view-set > .card')].map((c) => Math.round(c.getBoundingClientRect().top)));
    check(w < 768 || tops.filter((t) => t === tops[0]).length === 2, name + ': 設定 columns start level: ' + tops);
    // 週報: the table in two columns on tablets, the bottom bar following the wider page
    await menuGo(p, 'hist'); await p.waitForTimeout(200);
    check(await p.evaluate(() => getComputedStyle(document.getElementById('rp-table')).columnCount) === (w >= 768 ? '2' : 'auto'), name + ': 週報 table columns');
    const [tl2, tr2, cl2, cr2] = await p.evaluate(() => { const bs = [...document.querySelectorAll('#tabbar button')], c = document.querySelector('.wrap').getBoundingClientRect();
      return [bs[0].getBoundingClientRect().left, bs[bs.length - 1].getBoundingClientRect().right, c.left, c.right]; });
    check(tl2 >= cl2 - 1 && tr2 <= cr2 + sb + 1 || w < 768, name + ': 週報: bottom bar lines up with the content');
    check(!errs.length, name + ': no page errors: ' + errs);
    await ctx.close();
  }
  await b.close();
})().catch((e) => { console.error(e); process.exit(1); });
