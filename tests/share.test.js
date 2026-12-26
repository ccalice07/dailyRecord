const { chromium } = require('playwright');
(async () => {
  const PAGE = require('./helpers').page();
  const b = await chromium.launch();
  for (const can of [false, true, 'none']) {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
    await ctx.addInitScript((can) => {
      if (can === 'none') return;
      const docs = {};
      const col = (path) => ({ orderBy: () => col(path), limit: () => col(path), doc: (id) => ({ get: async () => ({ exists: false, data: () => ({}) }), set: async (d) => { window.__dbw = (window.__dbw || 0) + 1; } , delete: async () => {} }),
        onSnapshot: (cb) => { setTimeout(() => cb({ docs: [], metadata: { fromCache: false } }), 50); return () => {}; } });
      window.claude = { use: async (n) => n === 'db' ? { collection: col } : n === 'user' ? { id: async () => 'u1', can: async () => can } : null };
    }, can);
    const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.route('**/*', r => require('./helpers').local(r.request().url()) ? r.continue() : r.abort());
    await p.goto(PAGE + '#water'); await require('./helpers').ready(p);
    const ls = await p.evaluate(() => JSON.stringify(Object.fromEntries(Object.keys(localStorage).filter((k) => k.startsWith('dailyRecord.day.')).map((k) => [k.slice(16), JSON.parse(localStorage.getItem(k))]))));
    console.log('can=' + can, '| status:', await p.textContent('#status'), '| note visible:', await p.isVisible('#localnote'), '| water:', await p.textContent('#water'), '| local saved:', !!ls && ls.includes('"water":1'), '| db writes:', await p.evaluate(() => window.__dbw || 0), '| errs:', errs);
    if (can === false) console.log('note:', await p.textContent('#localnote'));
    await ctx.close();
  }
  await b.close();
})();
