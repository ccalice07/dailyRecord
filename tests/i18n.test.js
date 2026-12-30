// English interface: text and placeholders switch, saved data stays in Chinese, switching back restores Chinese.
const { chromium } = require('playwright');
const { page, check, menuGo, local } = require('./helpers');
(async () => {
  const PAGE = page();
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
  await ctx.addInitScript(() => { if (!sessionStorage.getItem('s')) { sessionStorage.setItem('s', '1'); localStorage.setItem('dailyRecord._profile', JSON.stringify({ sex: 'f' })); } });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  await p.route('**/*', (r) => local(r.request().url()) ? r.continue() : r.abort());
  await p.goto(PAGE); await require('./helpers').ready(p);
  await p.click('#menubtn'); await p.click('[data-lang-set="en"]'); await p.waitForTimeout(800);
  check(await p.evaluate(() => document.documentElement.lang) === 'en', 'html lang is en');
  check((await p.innerText('h1')).startsWith('Health Journal'), 'title translated');
  await p.click('#menubtn');
  check((await p.innerText('#menu')).includes('AI advice'), 'menu translated');
  await menuGo(p, 'food');
  check(await p.getAttribute('#m-food', 'placeholder') === 'e.g. chicken rice box (half rice), unsweetened soy milk', 'placeholder translated');
  check((await p.locator('#m-type option').allInnerTexts()).includes('Lunch'), 'meal options translated');
  await p.selectOption('#m-type', { label: 'Lunch' }); await p.fill('#m-food', '牛肉麵'); await p.click('#m-add'); await p.waitForTimeout(1500);
  const d = JSON.parse(await p.evaluate(() => JSON.stringify(Object.fromEntries(Object.keys(localStorage).filter((k) => k.startsWith('dailyRecord.day.')).map((k) => [k, JSON.parse(localStorage.getItem(k))])))));
  const meal = Object.values(d)[0].meals[0];
  check(meal.type === '午餐' && meal.food === '牛肉麵', 'saved data stays Chinese');
  check((await p.innerText('#meals')).includes('Lunch') && (await p.innerText('#meals')).includes('牛肉麵'), 'list shows Lunch and the user text unchanged');
  check((await p.textContent('#savemsg')).includes('Saved'), 'dynamic status translated: ' + await p.textContent('#savemsg'));
  await p.click('#menubtn'); await p.click('[data-lang-set="zh"]'); await p.waitForTimeout(800);
  check((await p.innerText('h1')).startsWith('健康日誌'), 'back to Chinese');
  // A new English reader must not be asked to agree to Chinese text: no Chinese left in the terms or on 首頁.
  { const c2 = await b.newContext({ viewport: { width: 390, height: 844 } });
    await c2.addInitScript(() => localStorage.setItem('dailyRecord.lang', 'en'));
    const q = await c2.newPage(); await q.clock.setFixedTime(new Date(2026, 10, 20, 17, 0)); await q.route('**/*', (r) => local(r.request().url()) ? r.continue() : r.abort());
    const left = (sel) => q.evaluate((s) => { const w = document.createTreeWalker(document.querySelector(s), NodeFilter.SHOW_TEXT), out = []; let n;
      while ((n = w.nextNode())) if (/[\u4e00-\u9fff]/.test(n.nodeValue) && !n.parentElement.closest('[translate="no"], script, style, textarea, option')) out.push(n.nodeValue.trim().slice(0, 40)); return out; }, sel);
    await q.goto(page({ terms: true })); await require('./helpers').ready(q);
    const terms = await left('#terms'); check(!terms.length, 'terms fully in English: ' + terms.join(' | '));
    await q.click('#terms-ok'); await q.waitForTimeout(300);
    check(await q.isVisible('#water-nudge') && await q.isVisible('#sex-ask'), 'home prompts shown');
    const home = [...await left('#water-nudge'), ...await left('#sex-ask'), ...await left('#todo-label')]; check(!home.length, 'home prompts in English: ' + home.join(' | '));
    await c2.close(); }
  console.log('errs', errs); check(!errs.length, 'no page errors'); await b.close();
})();
