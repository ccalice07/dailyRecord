// Two devices edit the same day: saving merges with the other device's changes instead of overwriting them.
const { chromium } = require('playwright');
const { page, check, menuGo, local } = require('./helpers');
(async () => {
  const PAGE = page();
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
  await ctx.addInitScript(() => {
    const t = new Date(), k = t.getFullYear() + '-' + String(t.getMonth() + 1).padStart(2, '0') + '-' + String(t.getDate()).padStart(2, '0');
    window.__today = k;
    const store = new Map([[k, { date: k, updatedAt: '2026-01-01T00:00:00Z', water: 2, meals: [{ type: '早餐', time: '08:00', food: '蛋餅' }], health: { symptoms: [] } }]]);
    window.__store = store;
    const snap = () => ({ metadata: { fromCache: false }, docs: [...store.keys()].filter((x) => x[0] !== '_').map((id) => ({ id, exists: true, data: () => JSON.parse(JSON.stringify(store.get(id))) })) });
    const q = { limit: () => q, get: async () => snap(), onSnapshot: (cb) => { window.__push = () => cb(snap()); setTimeout(() => cb(snap()), 30); return () => {}; } };
    const col = { orderBy: () => q, doc: (id) => ({ get: async () => ({ exists: store.has(id), data: () => JSON.parse(JSON.stringify(store.get(id))) }), set: async (v) => { store.set(id, JSON.parse(JSON.stringify(v))); }, delete: async () => { store.delete(id); } }) };
    window.claude = { use: async (n) => n === 'db' ? { collection: () => col } : n === 'user' ? { id: async () => 'u1', can: async () => true } : null };
  });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  await p.route('**/*', (r) => local(r.request().url()) ? r.continue() : r.abort());
  await p.goto(PAGE); await require('./helpers').ready(p);
  check(await p.evaluate(() => typeof merge3) === 'function', 'merge3 module loaded');
  await p.click('#menubtn'); await menuGo(p, 'body');
  await p.locator('#mood button').nth(3).click();               // this device: mood 好
  // meanwhile the other device adds lunch and drinks water (no snapshot delivered yet)
  await p.evaluate(() => { const r = window.__store.get(window.__today); r.meals.push({ type: '午餐', time: '12:30', food: '牛肉麵' }); r.water = 5; r.updatedAt = '2026-01-01T01:00:00Z'; });
  await p.waitForTimeout(1500);
  const saved = await p.evaluate(() => window.__store.get(window.__today));
  check(saved.health.mood === 4, 'this device\'s mood kept');
  check(saved.meals.map((m) => m.food).join(',') === '蛋餅,牛肉麵', 'other device\'s lunch kept');
  check(saved.water === 5, 'other device\'s water kept');
  check((await p.textContent('#savemsg')).includes('合併'), 'tells the user it merged');
  // 刪除全部資料 in account mode removes the days and the meta docs
  await p.evaluate(() => window.__store.set('_profile', { sex: 'f' }));
  await p.click('#menubtn'); await menuGo(p, 'set');
  await require('./helpers').openData(p); await p.click('#wipe'); await p.fill('#wipe-word', '刪除'); await p.click('#wipe-go'); await p.waitForTimeout(400);
  check(await p.evaluate(() => window.__store.size) === 0, 'account data all deleted');
  console.log('errs', errs); check(!errs.length, 'no page errors'); await b.close();
})();
