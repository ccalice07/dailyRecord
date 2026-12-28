// 訪客試用 and 登入 on the self-hosted copy (js/signin.js) with a stand-in account (fakeAccount, js/lib/account.js):
// no account → as before; guest day 1 → can record; day 8 → read-only; sign up → move the trial's days in
// without overwriting newer ones; sign out, delete the account. AI hidden off claude.ai, shown on it.
// Last, the real Firebase module with a made-up project and no network: it still starts as a guest.
const { chromium, devices } = require('playwright');
const { page, check, local, ready, ORIGIN, menuGo } = require('./helpers');
(async () => {
  const PAGE = page({ noai: true }); const b = await chromium.launch();
  const errs = [];
  const open = async (init, hash = '') => {
    const ctx = await b.newContext({ ...devices['Pixel 7'] }); await ctx.addInitScript(() => { window.__testSkipTerms = true; });
    await ctx.addInitScript(init.script, init.arg);
    const p = await ctx.newPage(); p.on('pageerror', (e) => errs.push(e.message));
    await p.route('**/*', (r) => local(r.request().url()) ? r.continue() : r.abort());
    await p.goto(PAGE + hash); await ready(p);
    return p;
  };
  const day = (n) => { const d = new Date(); d.setDate(d.getDate() - n); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
  const profile = JSON.stringify({ sex: 'f', introDone: true });

  // 1. No account set up: everything as before, no trial.
  let p = await open({ script: (pr) => { localStorage.setItem('dailyRecord._profile', pr); }, arg: profile }, '#water');
  check(await p.isHidden('#acct') && await p.isHidden('#localnote-in') && await p.isHidden('#trialover'), 'no account: no sign-in, no trial');
  check(await p.evaluate(() => draft.water) === 1, 'no account: #water records');
  check(await p.evaluate(() => document.documentElement.classList.contains('no-ai')) && await p.isHidden('.ic[data-go="ai"]'), 'off claude.ai: AI icon hidden');
  await menuGo(p, 'set'); check(await p.isHidden('#pf-ai'), 'off claude.ai: AI permission switch hidden');
  await p.context().close();

  // The stand-in account; localStorage persists per context, so one context covers the sign-in story.
  const ctx = await b.newContext({ ...devices['Pixel 7'] }); await ctx.addInitScript(() => { window.__testSkipTerms = true; });
  const seed = { profile, start: day(0), newer: day(2), remote: day(2) };
  await ctx.addInitScript((s) => {
    window.__testAccount = true;
    if (!localStorage.getItem('seeded')) {
      localStorage.setItem('seeded', '1'); localStorage.setItem('dailyRecord._profile', s.profile); localStorage.setItem('dailyRecord.trialStart', s.start);
      // the account (made in the sign-up below: uid email-0) already has a newer record for one day
      localStorage.setItem('hjTestAccount.acct.email-0.' + s.remote, JSON.stringify({ date: s.remote, water: 9, updatedAt: '2999-01-01T00:00:00Z' }));
    }
  }, seed);
  p = await ctx.newPage(); p.on('pageerror', (e) => errs.push(e.message));
  await p.route('**/*', (r) => local(r.request().url()) ? r.continue() : r.abort());
  const go = async (hash = '') => { await p.goto(ORIGIN + '/tests/helpers.js'); await p.goto(PAGE + hash); await ready(p); }; // a real reload

  // 2. Guest, day 1: counter, can record.
  await go('#water');
  check(/還剩 7 天/.test(await p.textContent('#localnote-t')) && await p.isVisible('#localnote-in'), 'guest day 1: 還剩 7 天 and 登入');
  check(await p.evaluate(() => draft.water) === 1, 'guest day 1: #water records');
  await p.evaluate(async (d) => { days.set(d, { date: d, water: 4, updatedAt: '2026-01-01T00:00:00Z' }); saveLocal(); }, day(2));
  await p.evaluate(async (d) => { days.set(d, { date: d, water: 3, updatedAt: '2026-01-01T00:00:00Z' }); saveLocal(); }, day(3));

  // 3. Day 8: read-only.
  await p.evaluate((d) => localStorage.setItem('dailyRecord.trialStart', d), day(7));
  await go('#water');
  check(await p.evaluate(() => document.documentElement.classList.contains('trial-over')) && await p.isVisible('#trialover'), 'day 8: 試用已結束 card');
  check(await p.evaluate(() => draft.water) === 1, 'day 8: #water refused (still the one cup from day 1)');
  check(await p.evaluate(() => document.querySelector('#view-day [data-page="sleep"]').inert && document.querySelector('#view-day [data-page="food"]').inert), 'day 8: record cards inert');
  await menuGo(p, 'past'); check(await p.isVisible('#view-past') && !(await p.evaluate(() => document.querySelector('#view-past').closest('[inert]'))), 'day 8: 過往記錄 opens');
  await menuGo(p, 'set');
  check(!(await p.evaluate(() => !!document.querySelector('#bk-copy') && !!document.querySelector('#bk-copy').closest('[inert]'))), 'day 8: backup still usable');

  // 4. Sign up from the card; the trial's days move in, the account's newer day stays.
  await menuGo(p, 'home'); await p.tap('#trialover-in'); check(await p.isVisible('#signin'), 'sign-in dialog opens');
  await p.fill('#signin-email', 'a@b.co'); await p.fill('#signin-pw', '123'); await p.tap('#signin-up');
  check(/至少要 6/.test(await p.textContent('#signin-msg')), 'weak password: Chinese message');
  await p.fill('#signin-pw', '123456');
  await Promise.all([p.waitForEvent('load'), p.tap('#signin-up')]); await ready(p);
  check(await p.isVisible('#import'), 'after sign-up: asks to move the trial days');
  await Promise.all([p.waitForEvent('load', { timeout: 8000 }), p.tap('#import-yes')]); await ready(p);
  const acc = await p.evaluate(() => Object.fromEntries(Object.keys(localStorage).filter((k) => k.startsWith('hjTestAccount.acct.email-0.')).map((k) => [k.split('.').pop(), JSON.parse(localStorage.getItem(k))])));
  check(acc[day(0)] && acc[day(0)].water === 1 && acc[day(3)] && acc[day(3)].water === 3, 'moved into the account: ' + Object.keys(acc).sort().join(','));
  check(acc[day(2)].water === 9, "the account's newer day was not overwritten");
  check(acc._profile && acc._profile.sex === 'f', 'profile came along (the account had none)');
  check(await p.isHidden('#import') && await p.isHidden('#trialover') && !(await p.evaluate(() => document.documentElement.classList.contains('trial-over'))), 'signed in: asked once, no trial limit');
  await p.evaluate(() => localStorage.removeItem('dailyRecord.lastLink')); // the 15-second repeat check
  await go('#water');
  const w = await p.evaluate(() => [draft.water, mode]);
  check(w[0] === 2 && w[1] === 'db', 'signed in: #water records into the account ' + w);
  await menuGo(p, 'set');
  check(/a@b\.co/.test(await p.textContent('#acct-who')) && await p.isVisible('#acct-out') && await p.isVisible('#acct-clear'), 'settings: email, 登出, 清除試用紀錄');
  await p.tap('#acct-clear'); await p.tap('#acct-clear');
  check(await p.evaluate(() => !Object.keys(localStorage).some((k) => k.startsWith('dailyRecord.day.'))) && await p.isHidden('#acct-clear'), 'trial copy on this phone cleared');

  // 5. Sign out → guest (the trial is still over); sign in again → no second ask; delete the account.
  await Promise.all([p.waitForEvent('load'), p.tap('#acct-out')]); await ready(p);
  check(await p.evaluate(() => mode) === 'local' && await p.isVisible('#trialover'), 'signed out: guest again, trial over');
  await p.tap('#trialover-in'); await p.fill('#signin-email', 'a@b.co'); await p.fill('#signin-pw', 'wrong1'); await p.tap('#signin-go');
  check(/密碼不對/.test(await p.textContent('#signin-msg')), 'wrong password: Chinese message');
  await p.fill('#signin-pw', '123456'); await Promise.all([p.waitForEvent('load'), p.tap('#signin-go')]); await ready(p);
  check(await p.isHidden('#import') && await p.evaluate(() => mode) === 'db', 'signed in again: not asked again');
  await menuGo(p, 'set'); await p.tap('#acct-del'); await Promise.all([p.waitForEvent('load'), p.tap('#acct-del')]); await ready(p);
  check(await p.evaluate(() => !Object.keys(localStorage).some((k) => k.startsWith('hjTestAccount.acct.email-0.')) && mode === 'local'), 'account deleted: its records gone, guest again');
  await ctx.close();

  // 6. On claude.ai (a stand-in window.claude): no trial even with an account set up, AI shown.
  p = await open({ script: (pr) => { localStorage.setItem('dailyRecord._profile', pr); window.__testAccount = true; window.claude = { use: async () => null }; }, arg: profile });
  check(await p.isVisible('.ic[data-go="ai"]') && await p.isHidden('#acct') && await p.isHidden('#trialover'), 'claude.ai: AI shown, no trial');
  await p.context().close();

  // 7. The real Firebase module, a made-up project, no network: starts as a guest, CSP lets its hosts through.
  const c7 = await b.newContext({ ...devices['Pixel 7'] }); await c7.addInitScript(() => { window.__testSkipTerms = true; });
  await c7.addInitScript((pr) => { localStorage.setItem('dailyRecord._profile', pr); }, profile);
  p = await c7.newPage(); p.on('pageerror', (e) => errs.push(e.message));
  await p.route('**/*', (r) => {
    const u = r.request().url();
    if (u.endsWith('/js/firebase-config.js')) return r.fulfill({ contentType: 'text/javascript', body: 'window.healthJournalFirebase = { apiKey: "x", authDomain: "demo-hj.firebaseapp.com", projectId: "demo-hj", appId: "1:1:web:1" };' });
    return local(u) ? r.continue() : r.abort();
  });
  await p.goto(ORIGIN + '/index.html'); await ready(p, 12000);
  check(await p.evaluate(() => mode) === 'local' && /還剩 7 天/.test(await p.textContent('#localnote-t')), 'Firebase module loads; offline start as guest');
  const csp = await p.evaluate(() => (document.querySelector('meta[http-equiv="Content-Security-Policy"]') || {}).content || '');
  check(/connect-src 'self' https:\/\/firestore\.googleapis\.com/.test(csp) && /frame-src 'self' https:\/\/demo-hj\.firebaseapp\.com/.test(csp), 'CSP allows Firebase hosts');
  await c7.close();

  // 8. Inside the Android app (a stand-in window.Capacitor): Google sign-in goes through the native plugin, not a
  // popup; cancelling says nothing; then the token reaches Firebase (no network here: a Chinese network message).
  // No service worker in the app.
  const c8 = await b.newContext({ ...devices['Pixel 7'] }); await c8.addInitScript(() => { window.__testSkipTerms = true; });
  await c8.addInitScript((pr) => {
    localStorage.setItem('dailyRecord._profile', pr);
    window.__native = { calls: 0, cancel: true };
    window.Capacitor = { isNativePlatform: () => true, registerPlugin: (name) => ({ name, signInWithGoogle: async () => {
      window.__native.calls++;
      if (window.__native.cancel) throw Object.assign(new Error('The user canceled the sign-in flow.'), { code: 'SIGN_IN_CANCELED' });
      return { credential: { idToken: 'header.payload.sig' } };
    } }) };
  }, profile);
  p = await c8.newPage(); p.on('pageerror', (e) => errs.push(e.message));
  let popups = 0; p.on('popup', () => popups++);
  await p.route('**/*', (r) => {
    const u = r.request().url();
    if (u.endsWith('/js/firebase-config.js')) return r.fulfill({ contentType: 'text/javascript', body: 'window.healthJournalFirebase = { apiKey: "x", authDomain: "demo-hj.firebaseapp.com", projectId: "demo-hj", appId: "1:1:web:1" };' });
    return local(u) ? r.continue() : r.abort();
  });
  await p.goto(ORIGIN + '/index.html'); await ready(p, 12000);
  await p.tap('#localnote-in'); await p.tap('#signin-google'); await p.waitForTimeout(500);
  check(await p.evaluate(() => window.__native.calls) === 1 && popups === 0, 'app: Google sign-in uses the native plugin, no popup');
  check(await p.isHidden('#signin-msg'), 'app: cancelled → no message');
  await p.evaluate(() => { window.__native.cancel = false; });
  await p.tap('#signin-google');
  await p.waitForFunction(() => /連不上網路|沒有成功/.test(document.getElementById('signin-msg').textContent), null, { timeout: 15000 }).catch(() => {});
  check(/連不上網路/.test(await p.textContent('#signin-msg')), 'app: token sent to Firebase (offline here: ' + (await p.textContent('#signin-msg')) + ')');
  check((await p.evaluate(async () => (await navigator.serviceWorker.getRegistrations()).length)) === 0, 'app: no service worker');
  await c8.close();

  check(!errs.length, 'no page errors ' + errs.join(' | '));
  await b.close();
})();
