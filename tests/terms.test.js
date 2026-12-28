// 使用者條款: shown once before anything else (then the intro), blocks the app until agreed, remembered after
// reload, AI choice saved on claude.ai, not shown in demo mode, reopened read-only from 隱私與資料管理.
const { chromium } = require('playwright');
const H = require('./helpers');
const { check } = H;
(async () => {
  const b = await chromium.launch();
  const open = async (url, { scheme = 'light', claude = false } = {}) => {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, colorScheme: scheme });
    if (claude) await ctx.addInitScript(() => { window.claude = { use: async () => null }; });
    const p = await ctx.newPage(); p.errs = []; p.on('pageerror', (e) => p.errs.push(e.message));
    await p.route('**/*', (r) => H.local(r.request().url()) ? r.continue() : r.abort());
    await p.goto(url); await H.ready(p);
    return { ctx, p };
  };
  // off claude.ai: no AI choice
  { const { ctx, p } = await open(H.page({ terms: true, intro: true, noai: true }));
    check(await p.isVisible('#terms') && await p.isHidden('#intro'), 'new user: terms first, intro not yet');
    check(await p.isHidden('#terms-ai'), 'off claude.ai: no AI choice');
    const body = await p.innerText('#terms');
    check(body.includes('不是醫療建議') && body.includes('收集的資料') && body.includes('不分享、不販售'), 'health notice and privacy policy shown');
    const top = await p.evaluate(() => { const r = document.querySelector('#tabbar button').getBoundingClientRect(); return document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2).closest('#terms') !== null; });
    check(top, 'the app behind is covered until agreed');
    const box = await p.locator('#terms .intro-box').boundingBox();
    check(box.y >= 0 && box.y + box.height <= 844 && await p.isVisible('#terms-ok'), 'fits the screen with the button visible');
    await p.screenshot({ path: 'terms-light.png' });
    await p.click('#terms-ok'); await p.waitForTimeout(200);
    check(await p.isHidden('#terms') && await p.isVisible('#intro'), 'after agreeing: the intro');
    check(await p.evaluate(() => profile.termsOk === TERMS_VERSION && localStorage.getItem('dailyRecord.termsOk') === TERMS_VERSION), 'agreement saved');
    await p.click('#intro-skip'); await p.waitForTimeout(150); if (await p.isVisible('#intro-skip')) await p.click('#intro-skip');
    await p.reload(); await H.ready(p);
    check(await p.isHidden('#terms'), 'not asked again after reload');
    // settings: folded, and the policy can be read again
    await p.evaluate(() => show('set')); await p.waitForTimeout(150);
    check(await p.isHidden('#wipe') && await p.isHidden('#bk-restore') && await p.isHidden('#errlog') && await p.isVisible('#datamgmt'), 'settings: 隱私與資料管理 folded');
    check(await p.isVisible('#bk-copy') && await p.isHidden('#privacy-card'), 'backup copy stays; no privacy card');
    await p.click('#datamgmt summary');
    check(await p.isVisible('#wipe') && await p.isVisible('#bk-restore') && await p.isVisible('#errlog'), 'opened: delete, restore, error log');
    await p.screenshot({ path: 'terms-settings.png', fullPage: true });
    await p.click('#terms-view');
    check(await p.isVisible('#terms') && (await p.textContent('#terms-ok')) === '關閉' && await p.isHidden('#terms-ai-row'), 'read-only view');
    await p.keyboard.press('Escape'); check(await p.isHidden('#terms'), 'Escape closes the read-only view');
    check(p.errs.length === 0, 'no page errors ' + p.errs.join(' | ')); await ctx.close(); }
  // claude.ai: the AI choice is saved
  { const { ctx, p } = await open(H.page({ terms: true, intro: true }), { scheme: 'dark', claude: true });
    check(await p.isVisible('#terms-ai'), 'claude.ai: AI choice shown');
    await p.screenshot({ path: 'terms-dark.png' });
    await p.check('#terms-ai'); await p.click('#terms-ok'); await p.waitForTimeout(200);
    check(await p.evaluate(() => profile.aiConsent === true), 'AI agreed in the terms is saved');
    check(p.errs.length === 0, 'claude.ai: no page errors ' + p.errs.join(' | ')); await ctx.close(); }
  // demo mode: no terms
  { const { ctx, p } = await open(H.page({ terms: true, intro: true, noai: true }) + '#demo');
    check(await p.isHidden('#terms'), 'demo mode: no terms'); await ctx.close(); }
  await b.close();
})().catch((e) => { console.error(e); process.exit(1); });
