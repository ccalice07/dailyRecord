// delete-account.html (Google Play's account deletion page) with the stand-in account: no account set up → says
// so; sign in, type 刪除, the account and all its records are gone; a wrong password says so in Chinese.
const { chromium, devices } = require('playwright');
const { check, local, ORIGIN, page } = require('./helpers');
(async () => {
  page(); // starts the test server
  const b = await chromium.launch(), errs = [];
  const open = async (init) => {
    const ctx = await b.newContext({ ...devices['Pixel 7'] });
    if (init) await ctx.addInitScript(init);
    const p = await ctx.newPage(); p.on('pageerror', (e) => errs.push(e.message));
    await p.route('**/*', (r) => local(r.request().url()) ? r.continue() : r.abort());
    await p.goto(ORIGIN + '/delete-account.html'); await p.waitForTimeout(400);
    return p;
  };
  let p = await open();
  check(await p.isVisible('#da-none') && await p.isHidden('#da-in'), 'no account set up: says records are only on phones');
  check(await p.evaluate(() => !!document.querySelector('meta[http-equiv="Content-Security-Policy"]')), 'CSP set');
  await p.context().close();

  p = await open(() => {
    window.__testAccount = true;
    if (localStorage.getItem('seeded')) return; localStorage.setItem('seeded', '1');
    const P = 'hjTestAccount.acct.';
    localStorage.setItem(P + 'users', JSON.stringify({ 'a@b.co': { pw: '123456', uid: 'email-0' }, 'c@d.co': { pw: '123456', uid: 'email-1' } }));
    for (const [uid, id, v] of [['email-0', '2026-12-20', { date: '2026-12-20', water: 3 }], ['email-0', '_profile', { sex: 'f' }], ['email-0', '_inbody', { entries: [] }], ['email-1', '2026-12-20', { date: '2026-12-20', water: 5 }]])
      localStorage.setItem(P + uid + '.' + id, JSON.stringify(v));
  });
  check(await p.isVisible('#da-in'), 'account set up: sign-in form');
  await p.fill('#da-email', 'a@b.co'); await p.fill('#da-pw', 'nope12'); await p.tap('#da-go'); await p.waitForTimeout(200);
  check(/密碼不對/.test(await p.textContent('#da-msg')), 'wrong password: Chinese message');
  await p.fill('#da-pw', '123456'); await p.tap('#da-go'); await p.waitForTimeout(300);
  check(await p.isVisible('#da-who') && /a@b\.co/.test(await p.textContent('#da-email-t')), 'signed in: shows which account');
  check(await p.isDisabled('#da-del'), 'delete waits for typing 刪除');
  await p.fill('#da-word', '刪除'); await p.tap('#da-del'); await p.waitForTimeout(400);
  const left = await p.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith('hjTestAccount.acct.')));
  check(await p.isVisible('#da-done'), '已刪除 shown');
  check(!left.some((k) => k.includes('email-0')), 'all of the account\'s records deleted (days and settings)');
  check(left.includes('hjTestAccount.acct.email-1.2026-12-20'), "another account's records untouched");
  check(!JSON.parse(await p.evaluate(() => localStorage.getItem('hjTestAccount.acct.users')))['a@b.co'], 'the sign-in itself deleted');
  await p.context().close();
  check(!errs.length, 'no page errors ' + errs.join(' | '));
  await b.close();
})();
