// Backup in account mode: the live view holds 400 days, but 「複製全部紀錄」 must include every day.
const { chromium } = require('playwright');
const { page, check, menuGo } = require('./helpers');
(async () => {
  const PAGE = page();
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
  await ctx.addInitScript(() => {
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: async (t) => { window.__clip = t; } }, configurable: true });
    const store = new Map(), t = new Date(2026, 11, 25);
    for (let i = 0; i < 450; i++) { const d = new Date(t); d.setDate(d.getDate() - i);
      const k = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
      store.set(k, { date: k, water: 3, health: { symptoms: [] } }); }
    const snap = (ids) => ({ metadata: { fromCache: false }, docs: ids.map((id) => ({ id, exists: true, data: () => store.get(id) })) });
    const dates = (dir) => [...store.keys()].filter((k) => k[0] !== '_').sort((a, c) => dir === 'desc' ? c.localeCompare(a) : a.localeCompare(c));
    const query = (dir, n) => ({ limit: (m) => query(dir, m), get: async () => snap(dates(dir).slice(0, n || 1e9)), onSnapshot: (cb) => { setTimeout(() => cb(snap(dates(dir).slice(0, n || 1e9))), 50); return () => {}; } });
    const col = { orderBy: (f, dir) => query(dir), doc: (id) => ({ get: async () => ({ exists: store.has(id), data: () => store.get(id) }), set: async (v) => { store.set(id, v); }, delete: async () => { store.delete(id); } }) };
    window.claude = { use: async (n) => n === 'db' ? { collection: () => col } : n === 'user' ? { id: async () => 'u1', can: async () => true } : null };
  });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  await p.route('**/*', (r) => require('./helpers').local(r.request().url()) ? r.continue() : r.abort());
  await p.goto(PAGE); await require('./helpers').ready(p);
  await p.click('#menubtn'); await menuGo(p, 'set');
  await p.click('#bk-copy'); await p.waitForTimeout(300);
  const data = JSON.parse(await p.evaluate(() => window.__clip || '{}'));
  check(Object.keys(data.days || {}).length === 450, 'backup has all 450 days (live view holds 400)');
  check((await p.textContent('#bk-msg')).includes('450'), 'message counts 450 days');
  console.log('errs', errs); await b.close();
})();
