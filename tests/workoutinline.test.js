// 身體狀況頁: × on a plan exercise removes it from the plan (with 復原); ＋課表 moves a custom exercise into the plan.
const { chromium } = require('playwright');
const H = require('./helpers');
const { check, ready } = H;
const menuGo = async (p, pg) => { await H.menuGo(p, pg); await p.waitForTimeout(150); if (await p.isVisible('#menu')) await p.keyboard.press('Escape'); await p.waitForTimeout(150); };
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 390, height: 844 } }); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  await p.route('**/*', (r) => H.local(r.request().url()) ? r.continue() : r.abort());
  await p.goto(H.page()); await ready(p);
  const names = () => p.$$eval('#wk-sets .wk-set b', (bs) => bs.map((x) => x.textContent.split(' ')[0]));
  const planA = () => p.evaluate(() => wk('A').ex.map((e) => e.name));
  await menuGo(p, 'body'); await require('./helpers').openBody(p);
  await p.click('#wk-type button[data-k="A"]');
  check((await names()).length === 5 && await p.isVisible('#wk-set-del-4'), 'each plan exercise has ×');
  await p.click('#wk-set-del-4');                                  // 平板支撐
  await p.waitForSelector('#wk-set-undo');
  check(!(await names()).includes('平板支撐') && !(await planA()).includes('平板支撐'), '× removes it from the plan');
  check((await p.textContent('#wk-set-undo')).includes('平板支撐'), 'undo line names it');
  await p.screenshot({ path: 'wk-inline-undo.png' });
  await p.click('#wk-set-undo-btn'); await p.waitForTimeout(150);
  check(JSON.stringify(await planA()) === JSON.stringify(['伏地挺身', '啞鈴划船', '啞鈴肩推', '滑輪／彈力帶下拉', '平板支撐']) && await p.isHidden('#wk-set-undo'), '復原 puts it back in place');
  // logged value: confirm, value kept
  await p.fill('#wk-set-A-1', '10kg×12');
  let asked = '';
  p.once('dialog', (d) => { asked = d.message(); d.accept(); });
  await p.click('#wk-set-del-1'); await p.waitForSelector('#wk-set-undo');
  check(asked.includes('10kg×12'), 'asks first when today has a value');
  check(!(await planA()).includes('啞鈴划船') && await p.evaluate(() => draft.health.sets['啞鈴划船']) === '10kg×12', 'removed from plan, today keeps the value');
  await p.click('#wk-set-del-3'); await p.waitForTimeout(150);        // 平板支撐 (now 4th)
  await H.waitSaved(p);
  await p.reload(); await ready(p); await menuGo(p, 'body'); await require('./helpers').openBody(p);
  check(!(await names()).some((n) => n === '啞鈴划船' || n === '平板支撐'), 'still gone after reload');
  check(await p.isHidden('#wk-set-undo'), 'no undo line after reload');
  const tables = await p.evaluate(() => { renderPlan(); return document.getElementById('wk-plans').textContent; });
  check(!tables.includes('平板支撐'), '運動計畫 tables follow');
  // ＋課表
  await p.click('#wk-extra .btn.add'); await p.fill('#wk-x-name-0', '硬拉挺背'); await p.fill('#wk-x-det-0', '1kg×15×4');
  check(await p.isVisible('#wk-x-cal-0'), '＋課表 shown on a strength day');
  await p.click('#wk-x-cal-0'); await p.waitForTimeout(150);
  check((await names()).includes('硬拉挺背') && (await planA()).includes('硬拉挺背'), 'custom exercise joins the plan');
  const idx = (await names()).indexOf('硬拉挺背');
  check(await p.inputValue('#wk-set-A-' + idx) === '1kg×15×4' && !(await p.evaluate(() => (draft.health.extra || []).some((e) => e.name === '硬拉挺背'))), 'today\'s value moves over, custom row gone');
  check((await p.textContent('#toast')).includes('硬拉挺背'), 'toast says so');
  // duplicate refused
  await p.click('#wk-extra .btn.add'); await p.fill('#wk-x-name-0', '硬拉挺背'); await p.click('#wk-x-cal-0'); await p.waitForTimeout(100);
  check((await p.textContent('#toast')).includes('已經有'), 'already in the plan: refused');
  await p.screenshot({ path: 'wk-inline.png', fullPage: true });
  // not on cardio
  await p.click('#wk-type button[data-k="cardio"]'); await p.waitForTimeout(100);
  check(await p.isHidden('#wk-x-cal-0'), 'no ＋課表 on a non-strength day');
  check(!errs.length, 'no page errors ' + errs.join(' | '));
  await b.close();
})().catch((e) => { console.error(e); process.exit(1); });
