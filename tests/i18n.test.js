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
  console.log('errs', errs); check(!errs.length, 'no page errors'); await b.close();
})();
